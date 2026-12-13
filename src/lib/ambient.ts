'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

export const SOUNDS = [
  { id: 'rain', label: 'Rain', icon: '🌧️' },
  { id: 'brown', label: 'Deep focus', icon: '🌌' },
  { id: 'waves', label: 'Waves', icon: '🌊' },
  { id: 'wind', label: 'Forest wind', icon: '🍃' },
];

export function useAmbient() {
  const ctx = useRef<AudioContext | null>(null);
  const nodes = useRef<Record<string, GainNode>>({});
  const [vol, setVol] = useState<Record<string, number>>({});

  const ensure = useCallback((id: string): GainNode => {
    if (!ctx.current) ctx.current = new AudioContext();
    const c = ctx.current;
    if (c.state === 'suspended') void c.resume();
    const have = nodes.current[id];
    if (have) return have;
    const len = c.sampleRate * 4;
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (id === 'rain') d[i] = w * 0.35;
      else { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const f = c.createBiquadFilter();
    f.type = id === 'rain' ? 'highpass' : 'lowpass';
    f.frequency.value = id === 'rain' ? 1800 : id === 'wind' ? 500 : id === 'waves' ? 700 : 1200;
    const mod = c.createGain();
    mod.gain.value = id === 'waves' || id === 'wind' ? 0.6 : 1;
    if (id === 'waves' || id === 'wind') {
      const lfo = c.createOscillator();
      lfo.frequency.value = id === 'waves' ? 0.12 : 0.07;
      const lg = c.createGain();
      lg.gain.value = 0.4;
      lfo.connect(lg);
      lg.connect(mod.gain);
      lfo.start();
    }
    const g = c.createGain();
    g.gain.value = 0;
    src.connect(f);
    f.connect(mod);
    mod.connect(g);
    g.connect(c.destination);
    src.start();
    nodes.current[id] = g;
    return g;
  }, []);

  const set = useCallback((id: string, v: number) => {
    ensure(id).gain.value = v * v;
    setVol((s) => ({ ...s, [id]: v }));
  }, [ensure]);

  useEffect(() => () => { void ctx.current?.close(); }, []);
  return { vol, set };
}