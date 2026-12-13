import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { name?: string; age?: number; grade?: string; curriculum?: string; subject?: string; goal?: string; lang?: string };
type Body = {
  mode?: string;
  messages?: { role: string; text: string }[];
  socratic?: boolean;
  image?: { mime: string; data: string } | null;
  ctx?: Ctx;
  minutes?: number;
  plan?: { hours?: string; target?: string };
};
type QItem = { q: string; options: string[]; answer: number; why: string };

function isArabicText(t: string): boolean {
  return /[\u0600-\u06FF]/.test(t);
}

function getModel(): string {
  return (process.env.GEMINI_MODEL || 'gemini-2.5-flash-lite').trim();
}

const who = (c: Ctx, prompt: string) => {
  const useAr = c.lang === 'ar' || isArabicText(prompt);
  return (
    `Student: ${c.name || 'student'}, grade "${c.grade || '?'}", curriculum "${c.curriculum || '?'}". ` +
    `CRITICAL: Reply strictly in ${useAr ? 'Arabic' : 'English'}. ` +
    `Be 100% factually accurate and thorough when explaining laws, formulas, theorems, or concepts (include statement/formula, variables/conditions, and a clear example when applicable).`
  );
};

async function gemini(
  system: string,
  contents: unknown[],
  json: boolean,
  maxOutputTokens = 750,
): Promise<{ text: string | null; reason: string; model?: string; serverMs: number }> {
  const start = Date.now();
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return { text: null, reason: 'missing_key', serverMs: Date.now() - start };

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
      return { text: null, reason: `http_${r.status}_${model}:${errText.slice(0, 140)}`, serverMs: Date.now() - start };
    }
    const j = (await r.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const out = j.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || null;
    if (!out) return { text: null, reason: `empty_response_${model}`, serverMs: Date.now() - start };
    return { text: out, reason: 'ok', model, serverMs: Date.now() - start };
  } catch (e) {
    return { text: null, reason: `fetch_error:${e instanceof Error ? e.message : 'unknown'}`, serverMs: Date.now() - start };
  }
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
    const sys = `Write 5 short mastery-check MCQs. ${who(c, c.goal || c.subject || '')} Return ONLY JSON array of 5 objects: {"q":string,"options":[4 strings],"answer":0-3,"why":short accurate reason}. No trivia.`;
    const res = await gemini(
      sys,
      [{ role: 'user', parts: [{ text: `Subject: ${c.subject || 'general'}. Goal: ${c.goal || 'general review'}. Minutes: ${b.minutes ?? 25}.` }] }],
      true,
      900,
    );
    const q = res.text ? parseQuiz(res.text) : null;
    return NextResponse.json(q ? { quiz: q, source: 'gemini', model: res.model, serverMs: res.serverMs } : { quiz: localQuiz(c), source: 'local', reason: res.reason, serverMs: res.serverMs });
  }

  if (b.mode === 'plan') {
    const hours = Number(b.plan?.hours) || 2;
    const target = b.plan?.target || c.goal || 'general revision';
    const sys = `Study planner. ${who(c, target)} Give a clear Pomodoro study plan with short breaks and a 5-min recall check. Plain text, no tables.`;
    const res = await gemini(
      sys,
      [{ role: 'user', parts: [{ text: `${hours}h for ${target}. Subjects: ${c.subject || 'any'}.` }] }],
      false,
      850,
    );
    if (res.text) return NextResponse.json({ text: res.text, source: 'gemini', model: res.model, serverMs: res.serverMs });
    const blocks = Math.max(1, Math.round((hours * 60) / 30));
    const lines = Array.from({ length: blocks }, (_, i) => `${i + 1}. 25 min focus on ${target} (part ${i + 1}) + 5 min break`);
    return NextResponse.json({ text: `${ar ? 'خطة مذاكرة' : 'Study plan'} (${hours}h):\n${lines.join('\n')}\n\nFinish with a 5-minute recall: close your notes and write what you remember.`, source: 'local', reason: res.reason, serverMs: res.serverMs });
  }

  const msgs = (b.messages ?? []).slice(-5).map((m) => ({
    ...m,
    text: m.text.length > 800 ? m.text.slice(-800) : m.text,
  }));
  const last = msgs[msgs.length - 1]?.text ?? '';
  const replyInArabic = ar || isArabicText(last);

  const sys =
    `Study companion. ${who(c, last)} ` +
    (b.socratic
      ? 'SOCRATIC MODE: guide step by step with clear questions and hints without giving the final answer directly.'
      : 'Provide a complete, detailed, and well-structured explanation covering all key details, rules/formulas, definitions/conditions, and a concrete example.');

  const contents = msgs.map((m, i) => {
    const parts: unknown[] = [{ text: m.text }];
    if (b.image && i === msgs.length - 1 && m.role === 'user') parts.push({ inlineData: { mimeType: b.image.mime, data: b.image.data } });
    return { role: m.role === 'ai' ? 'model' : 'user', parts };
  });

  const res = contents.length ? await gemini(sys, contents, false, 750) : { text: null, reason: 'no_messages', model: undefined, serverMs: 0 };
  if (res.text) return NextResponse.json({ text: res.text, source: 'gemini', model: res.model, serverMs: res.serverMs });

  const fallbackText = replyInArabic
    ? `تعذّر إكمال الرد الآن (${res.reason}). أعد المحاولة أو اكتب سؤالك بوضوح.`
    : `Could not complete the response right now (${res.reason}). Please retry or clarify your question.`;

  return NextResponse.json({ text: fallbackText, source: 'local', reason: res.reason, serverMs: res.serverMs });
}