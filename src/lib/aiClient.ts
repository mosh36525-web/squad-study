import type { QItem } from './types';

export type AiReply = {
  text?: string;
  quiz?: QItem[];
  source?: string;
  model?: string;
  serverMs?: number;
  elapsedSec?: number;
};

export async function callAi(body: Record<string, unknown>): Promise<AiReply> {
  const started = performance.now();
  try {
    const r = await fetch('/api/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const elapsedSec = Number(((performance.now() - started) / 1000).toFixed(2));
    if (!r.ok) throw new Error('bad status');
    const data = (await r.json()) as AiReply;
    return { ...data, elapsedSec };
  } catch {
    const elapsedSec = Number(((performance.now() - started) / 1000).toFixed(2));
    return {
      text: 'You seem to be offline. Try explaining the topic out loud in your own words, then come back and I will check it with you.',
      source: 'offline',
      elapsedSec,
    };
  }
}

export async function streamAi(
  body: Record<string, unknown>,
  onChunk: (fullText: string, source: string, elapsedSec: number, serverMs?: number) => void,
): Promise<AiReply> {
  const started = performance.now();
  let acc = '';
  let source = 'gemini';
  let model: string | undefined;
  let serverMs: number | undefined;

  try {
    const r = await fetch('/api/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, stream: true }),
    });

    if (!r.ok || !r.body) {
      const elapsedSec = Number(((performance.now() - started) / 1000).toFixed(2));
      return { text: 'Could not reach AI service.', source: 'local', elapsedSec };
    }

    const reader = r.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        const jsonStr = trimmed.slice(5).trim();
        if (!jsonStr) continue;
        try {
          const ev = JSON.parse(jsonStr) as {
            delta?: string;
            source?: string;
            model?: string;
            serverMs?: number;
            done?: boolean;
          };
          if (typeof ev.source === 'string' && ev.source) source = ev.source;
          if (typeof ev.model === 'string' && ev.model) model = ev.model;
          if (typeof ev.serverMs === 'number') serverMs = ev.serverMs;
          if (typeof ev.delta === 'string' && ev.delta) {
            acc += ev.delta;
            const secNow = Number(((performance.now() - started) / 1000).toFixed(2));
            onChunk(acc, source, secNow, serverMs);
          }
        } catch {
          // ignore partial SSE event
        }
      }
    }

    const elapsedSec = Number(((performance.now() - started) / 1000).toFixed(2));
    return { text: acc || '…', source, model, serverMs, elapsedSec };
  } catch {
    const elapsedSec = Number(((performance.now() - started) / 1000).toFixed(2));
    return {
      text: acc || 'You seem to be offline. Try explaining the topic out loud in your own words.',
      source: 'offline',
      elapsedSec,
    };
  }
}