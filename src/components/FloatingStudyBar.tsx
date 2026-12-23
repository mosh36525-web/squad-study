'use client';

import React, { useEffect, useRef, useState } from 'react';

type SoundPreset = 'off' | 'rain' | 'library' | 'lofi';

interface FloatingStudyBarProps {
  onOpenAi?: () => void;
}

const NOTES_KEY = 'squad_study_quick_notes_v1';

export default function FloatingStudyBar({ onOpenAi }: FloatingStudyBarProps) {
  const [sound, setSound] = useState<SoundPreset>('off');
  const [volume, setVolume] = useState<number>(0.25);
  const [notesOpen, setNotesOpen] = useState<boolean>(false);
  const [notes, setNotes] = useState<string>('');

  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const volumeRef = useRef(volume);
  const sourceRef = useRef<AudioNode | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(NOTES_KEY);
      if (saved) setNotes(saved);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(NOTES_KEY, notes);
    } catch {
      // ignore
    }
  }, [notes]);

  const stopAudio = () => {
    try {
      if (sourceRef.current && 'stop' in sourceRef.current) {
        (sourceRef.current as OscillatorNode | AudioBufferSourceNode).stop();
      }
      sourceRef.current?.disconnect();
    } catch {
      // ignore
    }
    sourceRef.current = null;
  };

  useEffect(() => {
    stopAudio();
    if (sound === 'off' || typeof window === 'undefined') return;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = audioCtxRef.current ?? new AudioCtx();
    audioCtxRef.current = ctx;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const gain = ctx.createGain();
    gain.gain.value = volumeRef.current;
    gain.connect(ctx.destination);
    gainRef.current = gain;

    if (sound === 'rain' || sound === 'library') {
      const bufferSize = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.03 * white) / 1.03;
        lastOut = data[i];
        data[i] *= sound === 'rain' ? 2.4 : 1.1;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = sound === 'rain' ? 'bandpass' : 'lowpass';
      filter.frequency.value = sound === 'rain' ? 900 : 420;

      noise.connect(filter);
      filter.connect(gain);
      noise.start();
      sourceRef.current = noise;
    } else if (sound === 'lofi') {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = 174;
      const subGain = ctx.createGain();
      subGain.gain.value = 0.25;
      osc.connect(subGain);
      subGain.connect(gain);
      osc.start();
      sourceRef.current = osc;
    }

    return () => {
      stopAudio();
    };
  }, [sound]);

  useEffect(() => {
    if (gainRef.current) {
      gainRef.current.gain.value = volume;
    }
  }, [volume]);
  useEffect(() => { volumeRef.current = volume; }, [volume]);

  return (
    <div dir="rtl" className="fixed bottom-4 left-1/2 z-40 w-[95vw] max-w-2xl -translate-x-1/2 space-y-2">
      {notesOpen && (
        <div className="rounded-2xl border border-white/15 bg-slate-950/95 p-3 shadow-2xl backdrop-blur">
          <div className="mb-1.5 flex items-center justify-between text-xs text-slate-300">
            <span className="font-semibold text-white">ملاحظات سريعة أثناء الجلسة</span>
            <button
              type="button"
              onClick={() => setNotesOpen(false)}
              className="text-slate-400 hover:text-white"
            >
              إغلاق
            </button>
          </div>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="اكتب نقطة مهمة أو سؤال عايز تراجعه..."
            className="w-full rounded-xl border border-white/10 bg-slate-900 p-2 text-xs text-white outline-none focus:border-amber-400"
          />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/15 bg-slate-950/90 px-3 py-2 text-xs text-slate-200 shadow-2xl backdrop-blur">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold text-slate-400 ml-1">أصوات التركيز:</span>
          {[
            { id: 'off', label: 'صامت' },
            { id: 'rain', label: 'مطر' },
            { id: 'library', label: 'مكتبة' },
            { id: 'lofi', label: 'لو-فاي' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSound(item.id as SoundPreset)}
              className={`rounded-lg px-2.5 py-1 font-medium transition ${
                sound === item.id
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-slate-900 text-slate-300 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
          <input
            type="range"
            min={0}
            max={0.6}
            step={0.05}
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            aria-label="مستوى الصوت"
            title="مستوى الصوت"
            className="w-16 accent-amber-400"
          />
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setNotesOpen((o) => !o)}
            title="دفتر ملاحظات سريع محفوظ تلقائياً"
            className="rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1 text-slate-200 hover:bg-white/10"
          >
            ملاحظات سريعة
          </button>
          {onOpenAi && (
            <button
              type="button"
              onClick={onOpenAi}
              title="فتح مساعد الذكاء الاصطناعي للمذاكرة"
              className="rounded-lg bg-emerald-500 px-2.5 py-1 font-bold text-slate-950 hover:bg-emerald-400"
            >
              مساعد الذكاء
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
