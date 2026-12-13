import type { QItem } from './types';

export type AiReply = { text?: string; quiz?: QItem[]; source?: string };

export async function callAi(body: Record<string, unknown>): Promise<AiReply> {
  try {
    const r = await fetch('/api/ai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error('bad status');
    return (await r.json()) as AiReply;
  } catch {
    return { text: 'You seem to be offline. Try explaining the topic out loud in your own words, then come back and I will check it with you.', source: 'offline' };
  }
}