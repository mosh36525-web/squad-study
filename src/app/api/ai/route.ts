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

function normalizeGreeting(text: string): string {
  return text
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .trim();
}

function instantGreeting(prompt: string, c: Ctx): string | null {
  const clean = normalizeGreeting(prompt);
  const name = c.name?.trim() || 'يا بطل';
  const ar = c.lang === 'ar' || isArabicText(prompt);
  const greetings = new Set([
    'اهلا', 'اهلا بك', 'اهلا وسهلا', 'مرحبا', 'مرحبا بك', 'سلام', 'السلام عليكم',
    'ازيك', 'عامل ايه', 'كيف حالك', 'hi', 'hello', 'hey', 'yo', 'sup', 'good morning', 'good evening',
  ]);
  if (!greetings.has(clean)) return null;
  return ar
    ? `أهلاً بك ${name}! كيف أقدر أساعدك في مذاكرتك اليوم؟`
    : `Hey ${name}! What are we studying today?`;
}

function getGeminiModel(): string {
  const m = (process.env.GEMINI_MODEL || 'gemini-2.5-flash-lite').trim();
  return m || 'gemini-2.5-flash-lite';
}

function getOpenAiModel(): string {
  const m = (process.env.OPENAI_MODEL || 'gpt-4o-mini').trim();
  return m || 'gpt-4o-mini';
}

const who = (c: Ctx, prompt: string, detailed = true) => {
  const useAr = c.lang === 'ar' || isArabicText(prompt);
  return (
    `Student: ${c.name || 'student'}, grade "${c.grade || '?'}", curriculum "${c.curriculum || '?'}". ` +
    `CRITICAL: Reply strictly in ${useAr ? 'Arabic' : 'English'}. ` +
    (detailed
      ? 'Be 100% factually accurate, smart, and thorough: give the direct answer/law/formula first, explain key terms/conditions clearly, and include a concrete example when helpful.'
      : 'Be accurate, natural, and concise.')
  );
};

async function callGeminiModel(
  model: string,
  system: string,
  contents: unknown[],
  json: boolean,
  maxOutputTokens: number,
  timeoutMs: number,
): Promise<{ text: string | null; reason: string; model: string }> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return { text: null, reason: 'missing_gemini_key', model };

  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      signal: AbortSignal.timeout(timeoutMs),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents,
        generationConfig: {
          temperature: 0.25,
          maxOutputTokens,
          ...(json ? { responseMimeType: 'application/json' } : {}),
        },
      }),
    });
    if (!r.ok) {
      const errBody = await r.text().catch(() => '');
      const shortErr = errBody.replace(/\s+/g, ' ').slice(0, 90);
      return { text: null, reason: `gem(${model}):${r.status}:${shortErr}`, model };
    }
    const j = (await r.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const out = j.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || null;
    if (!out) return { text: null, reason: `gem(${model}):empty`, model };
    return { text: out, reason: 'ok', model };
  } catch (e) {
    return { text: null, reason: `gem(${model}):${e instanceof Error ? e.message : 'err'}`, model };
  }
}

type ChatMsg = { role: string; text: string };

async function callOpenAiFallback(
  system: string,
  msgs: ChatMsg[],
  json: boolean,
  maxTokens: number,
  timeoutMs: number,
): Promise<{ text: string | null; reason: string; model: string }> {
  const key = process.env.OPENAI_API_KEY?.trim();
  const model = getOpenAiModel();
  if (!key) return { text: null, reason: 'missing_openai_key', model };

  const openAiMsgs = [
    { role: 'system', content: system },
    ...msgs.map((m) => ({
      role: m.role === 'ai' ? 'assistant' : 'user',
      content: m.text,
    })),
  ];

  try {
    const r = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      },
      signal: AbortSignal.timeout(timeoutMs),
      body: JSON.stringify({
        model,
        messages: openAiMsgs,
        temperature: 0.25,
        max_tokens: maxTokens,
        ...(json ? { response_format: { type: 'json_object' } } : {}),
      }),
    });
    if (!r.ok) {
      const errBody = await r.text().catch(() => '');
      const shortErr = errBody.replace(/\s+/g, ' ').slice(0, 90);
      return { text: null, reason: `oai(${model}):${r.status}:${shortErr}`, model };
    }
    const j = (await r.json()) as { choices?: { message?: { content?: string } }[] };
    const out = j.choices?.[0]?.message?.content?.trim() || null;
    if (!out) return { text: null, reason: `oai(${model}):empty`, model };
    return { text: out, reason: 'ok', model };
  } catch (e) {
    return { text: null, reason: `oai(${model}):${e instanceof Error ? e.message : 'err'}`, model };
  }
}

async function generateSmart(opts: {
  system: string;
  contents: unknown[];
  msgs: ChatMsg[];
  json: boolean;
  maxOutputTokens: number;
  allowImage: boolean;
}): Promise<{ text: string | null; source: 'gemini' | 'openai' | 'local'; model?: string; reason: string; serverMs: number }> {
  const start = Date.now();
  const primaryGemini = getGeminiModel();

  const g1 = await callGeminiModel(primaryGemini, opts.system, opts.contents, opts.json, opts.maxOutputTokens, 7500);
  if (g1.text) {
    return { text: g1.text, source: 'gemini', model: g1.model, reason: 'ok', serverMs: Date.now() - start };
  }

  const remaining = Math.max(2500, 14500 - (Date.now() - start));
  if (process.env.OPENAI_API_KEY?.trim() && !opts.allowImage) {
    const oa = await callOpenAiFallback(opts.system, opts.msgs, opts.json, opts.maxOutputTokens, Math.min(6500, remaining));
    if (oa.text) {
      return { text: oa.text, source: 'openai', model: oa.model, reason: 'ok', serverMs: Date.now() - start };
    }
    return {
      text: null,
      source: 'local',
      reason: `${g1.reason} | ${oa.reason}`,
      serverMs: Date.now() - start,
    };
  }

  return {
    text: null,
    source: 'local',
    reason: g1.reason,
    serverMs: Date.now() - start,
  };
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
    const topicText = `Subject: ${c.subject || 'general'}. Goal: ${c.goal || 'general review'}. Minutes: ${b.minutes ?? 25}.`;
    const sys = `Write 5 short mastery-check MCQs. ${who(c, c.goal || c.subject || '', false)} Return ONLY JSON array of 5 objects: {"q":string,"options":[4 strings],"answer":0-3,"why":short accurate reason}. No trivia.`;
    const res = await generateSmart({
      system: sys,
      contents: [{ role: 'user', parts: [{ text: topicText }] }],
      msgs: [{ role: 'user', text: topicText }],
      json: true,
      maxOutputTokens: 900,
      allowImage: false,
    });
    const q = res.text ? parseQuiz(res.text) : null;
    return NextResponse.json(
      q
        ? { quiz: q, source: res.source, model: res.model, serverMs: res.serverMs }
        : { quiz: localQuiz(c), source: 'local', reason: res.reason, serverMs: res.serverMs },
    );
  }

  if (b.mode === 'plan') {
    const hours = Number(b.plan?.hours) || 2;
    const target = b.plan?.target || c.goal || 'general revision';
    const planText = `${hours}h for ${target}. Subjects: ${c.subject || 'any'}.`;
    const sys = `Study planner. ${who(c, target, true)} Give a clear Pomodoro study plan with short breaks and a 5-min recall check. Plain text, no tables.`;
    const res = await generateSmart({
      system: sys,
      contents: [{ role: 'user', parts: [{ text: planText }] }],
      msgs: [{ role: 'user', text: planText }],
      json: false,
      maxOutputTokens: 850,
      allowImage: false,
    });
    if (res.text) return NextResponse.json({ text: res.text, source: res.source, model: res.model, serverMs: res.serverMs });
    const blocks = Math.max(1, Math.round((hours * 60) / 30));
    const lines = Array.from({ length: blocks }, (_, i) => `${i + 1}. 25 min focus on ${target} (part ${i + 1}) + 5 min break`);
    return NextResponse.json({
      text: `${ar ? 'خطة مذاكرة' : 'Study plan'} (${hours}h):\n${lines.join('\n')}\n\nFinish with a 5-minute recall: close your notes and write what you remember.`,
      source: 'local',
      reason: res.reason,
      serverMs: res.serverMs,
    });
  }

  const msgs = (b.messages ?? []).slice(-5).map((m) => ({
    ...m,
    text: m.text.length > 800 ? m.text.slice(-800) : m.text,
  }));
  const last = msgs[msgs.length - 1]?.text ?? '';
  const replyInArabic = ar || isArabicText(last);
  const hasImage = Boolean(b.image);

  if (!hasImage) {
    const g = instantGreeting(last, c);
    if (g) {
      return NextResponse.json({ text: g, source: 'gemini', model: 'instant-greeting', serverMs: 0 });
    }
  }

  const sys =
    `Study companion. ${who(c, last, !b.socratic)} ` +
    (b.socratic
      ? 'SOCRATIC MODE: guide step by step with clear questions and hints without giving the final answer directly.'
      : 'Provide a clear, smart, detailed explanation with key rules/formulas, conditions/definitions, and a concrete example.');

  const contents = msgs.map((m, i) => {
    const parts: unknown[] = [{ text: m.text }];
    if (b.image && i === msgs.length - 1 && m.role === 'user') parts.push({ inlineData: { mimeType: b.image.mime, data: b.image.data } });
    return { role: m.role === 'ai' ? 'model' : 'user', parts };
  });

  const res = contents.length
    ? await generateSmart({
        system: sys,
        contents,
        msgs,
        json: false,
        maxOutputTokens: 800,
        allowImage: hasImage,
      })
    : { text: null, source: 'local' as const, model: undefined, reason: 'no_messages', serverMs: 0 };

  if (res.text) {
    return NextResponse.json({ text: res.text, source: res.source, model: res.model, serverMs: res.serverMs });
  }

  const fallbackText = replyInArabic
    ? `تعذّر إكمال الرد الآن (${res.reason}). تحقّق من المفاتيح والموديلات في Vercel ثم أعد المحاولة.`
    : `Could not complete the response right now (${res.reason}). Check your keys and models in Vercel, then try again.`;

  return NextResponse.json({ text: fallbackText, source: 'local', reason: res.reason, serverMs: res.serverMs });
}