import type { QItem } from './types';

export type AiReply = {
  text?: string;
  quiz?: QItem[];
  source?: string;
  model?: string;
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