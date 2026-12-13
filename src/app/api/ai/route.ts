import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { name?: string; age?: number; grade?: string; curriculum?: string; subject?: string; goal?: string; lang?: string };
type Body = {
  mode?: string;
  stream?: boolean;
  messages?: { role: string; text: string }[];
  socratic?: boolean;
  image?: { mime: string; data: string } | null;
  ctx?: Ctx;
  minutes?: number;
  plan?: { hours?: string; target?: string };
};
type QItem = { q: string; options: string[]; answer: number; why: string };

const who = (c: Ctx) =>
  `Student: ${c.name || 'student'}, grade "${c.grade || '?'}", curriculum "${c.curriculum || '?'}". ` +
  `Reply in ${c.lang === 'ar' ? 'Arabic' : 'English'}. Be concise, direct, and accurate. Keep simple greetings/short questions to 1-2 short lines.`;

function getModel(): string {
  return (process.env.GEMINI_MODEL || 'gemini-2.5-flash-lite').trim();
}

async function gemini(
  system: string,
  contents: unknown[],
  json: boolean,
  maxOutputTokens = 400,
): Promise<{ text: string | null; reason: string; model?: string }> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return { text: null, reason: 'missing_key' };

  const model = getModel();
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      signal: AbortSignal.timeout(15000),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents,
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens,
          ...(json ? { responseMimeType: 'application/json' } : {}),
        },
      }),
    });
    if (!r.ok) {
      const errText = await r.text().catch(() => '');
      return { text: null, reason: `http_${r.status}_${model}:${errText.slice(0, 140)}` };
    }
    const j = (await r.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const out = j.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || null;
    if (!out) return { text: null, reason: `empty_response_${model}` };
    return { text: out, reason: 'ok', model };
  } catch (e) {
    return { text: null, reason: `fetch_error:${e instanceof Error ? e.message : 'unknown'}` };
  }
}

async function geminiStreamResponse(
  system: string,
  contents: unknown[],
  maxOutputTokens: number,
  fallbackText: string,
  reasonIfFallback: string,
): Promise<Response> {
  const key = process.env.GEMINI_API_KEY?.trim();
  const model = getModel();
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const pushEvent = (payload: Record<string, unknown>) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
      };

      if (!key) {
        pushEvent({ delta: fallbackText, source: 'local', reason: 'missing_key', done: true });
        controller.close();
        return;
      }

      try {
        const r = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
            signal: AbortSignal.timeout(15000),
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: system }] },
              contents,
              generationConfig: {
                temperature: 0.3,
                maxOutputTokens,
              },
            }),
          },
        );

        if (!r.ok || !r.body) {
          const errText = await r.text().catch(() => '');
          pushEvent({
            delta: fallbackText,
            source: 'local',
            reason: `http_${r.status}_${model}:${errText.slice(0, 120)}`,
            done: true,
          });
          controller.close();
          return;
        }

        const reader = r.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let sentAny = false;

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
            if (!jsonStr || jsonStr === '[DONE]') continue;
            try {
              const parsed = JSON.parse(jsonStr) as {
                candidates?: { content?: { parts?: { text?: string }[] } }[];
              };
              const piece = parsed.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
              if (piece) {
                sentAny = true;
                pushEvent({ delta: piece, source: 'gemini', model, done: false });
              }
            } catch {
              // ignore partial SSE chunks
            }
          }
        }

        if (!sentAny) {
          pushEvent({ delta: fallbackText, source: 'local', reason: reasonIfFallback || `empty_${model}`, done: true });
        } else {
          pushEvent({ source: 'gemini', model, done: true });
        }
        controller.close();
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'unknown';
        pushEvent({ delta: fallbackText, source: 'local', reason: `fetch_error:${msg}`, done: true });
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}

function parseQuiz(t: string): QItem[] | null {
  try {
    const a = JSON.parse(t.replace(/```json|```/g, '').trim()) as unknown;
    const list = Array.isArray(a) ? a : (a as { questions?: unknown }).questions;
    if (!Array.isArray(list)) return null;
    const out = list
      .map((x) => {
        const o = x as Record<string, unknown>;
        return { q: String(o.q), options: Array.isArray(o.options) ? o.options.map(String).slice(0, 4) : [], answer: Number(o.answer), why: String(o.why || '') };
      })
      .filter((x) => x.options.length >= 2 && x.answer >= 0 && x.answer < x.options.length);
    return out.length ? out : null;
  } catch { return null; }
}

function localQuiz(c: Ctx): QItem[] {
  const topic = c.goal || c.subject || 'your topic';
  return [
    { q: `You just studied "${topic}". Which action best proves you understood it?`, options: ['Re-reading your notes once more', 'Explaining it from memory without looking', 'Highlighting the key lines', 'Copying the textbook summary'], answer: 1, why: 'Retrieval practice (recalling without help) exposes gaps that re-reading hides.' },
    { q: 'You get a question wrong. What is the most useful next step?', options: ['Skip it and move on', 'Memorise the correct answer only', 'Find why your reasoning failed, then retry a similar problem', 'Assume the question was unfair'], answer: 2, why: 'Understanding the error pattern prevents repeating it.' },
    { q: 'What is the best way to retain today\'s session for next week?', options: ['Review once tomorrow, again in a few days, and again next week', 'Cram everything the night before the test', 'Never review, it is already learned', 'Review only the easy parts'], answer: 0, why: 'Spaced repetition beats cramming for long-term memory.' },
  ];
}

export async function POST(req: Request) {
  let b: Body;
  try { b = (await req.json()) as Body; } catch { return NextResponse.json({ text: 'Bad request.' }, { status: 400 }); }
  const c = b.ctx ?? {};
  const ar = c.lang === 'ar';

  if (b.mode === 'quiz') {
    const sys = `Write 5 short mastery-check MCQs. ${who(c)} Return ONLY JSON array of 5 objects: {"q":string,"options":[4 strings],"answer":0-3,"why":short reason}. No trivia.`;
    const res = await gemini(
      sys,
      [{ role: 'user', parts: [{ text: `Subject: ${c.subject || 'general'}. Goal: ${c.goal || 'general review'}. Minutes: ${b.minutes ?? 25}.` }] }],
      true,
      850,
    );
    const q = res.text ? parseQuiz(res.text) : null;
    return NextResponse.json(q ? { quiz: q, source: 'gemini', model: res.model } : { quiz: localQuiz(c), source: 'local', reason: res.reason });
  }

  if (b.mode === 'plan') {
    const hours = Number(b.plan?.hours) || 2;
    const target = b.plan?.target || c.goal || 'general revision';
    const sys = `Study planner. ${who(c)} Give a concise Pomodoro study plan with short breaks and a 5-min recall check. Plain text, no tables.`;
    const res = await gemini(
      sys,
      [{ role: 'user', parts: [{ text: `${hours}h for ${target}. Subjects: ${c.subject || 'any'}.` }] }],
      false,
      700,
    );
    if (res.text) return NextResponse.json({ text: res.text, source: 'gemini', model: res.model });
    const blocks = Math.max(1, Math.round((hours * 60) / 30));
    const lines = Array.from({ length: blocks }, (_, i) => `${i + 1}. 25 min focus on ${target} (part ${i + 1}) + 5 min break`);
    return NextResponse.json({ text: `${ar ? 'خطة مذاكرة' : 'Study plan'} (${hours}h):\n${lines.join('\n')}\n\nFinish with a 5-minute recall: close your notes and write what you remember.`, source: 'local', reason: res.reason });
  }

  const msgs = (b.messages ?? []).slice(-4).map((m) => ({
    ...m,
    text: m.text.length > 600 ? m.text.slice(-600) : m.text,
  }));
  const sys = `Study companion. ${who(c)} ` + (b.socratic
    ? 'SOCRATIC MODE: ask one short guiding question or tiny hint; never give the final answer directly.'
    : 'Answer accurately and concisely. Add a short example or check question only when helpful.');
  const contents = msgs.map((m, i) => {
    const parts: unknown[] = [{ text: m.text }];
    if (b.image && i === msgs.length - 1 && m.role === 'user') parts.push({ inlineData: { mimeType: b.image.mime, data: b.image.data } });
    return { role: m.role === 'ai' ? 'model' : 'user', parts };
  });

  const last = msgs[msgs.length - 1]?.text ?? '';
  const fallbackText = b.socratic
    ? `Let us think it through together. In your own words, what is the question really asking about "${last.slice(0, 80)}"?`
    : `Quick coach hint: write what is given and what is asked for "${last.slice(0, 80)}", then try the first step.`;

  if (b.stream && contents.length) {
    return geminiStreamResponse(sys, contents, 360, fallbackText, 'stream_unavailable');
  }

  const res = contents.length ? await gemini(sys, contents, false, 360) : { text: null, reason: 'no_messages', model: undefined };
  if (res.text) return NextResponse.json({ text: res.text, source: 'gemini', model: res.model });
  return NextResponse.json({ text: `${fallbackText} (${res.reason})`, source: 'local', reason: res.reason });
}