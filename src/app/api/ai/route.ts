import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { name?: string; age?: number; grade?: string; curriculum?: string; subject?: string; goal?: string; lang?: string };
type Body = {
  mode?: string; messages?: { role: string; text: string }[]; socratic?: boolean;
  image?: { mime: string; data: string } | null; ctx?: Ctx; minutes?: number; plan?: { hours?: string; target?: string };
};
type QItem = { q: string; options: string[]; answer: number; why: string };

const who = (c: Ctx) =>
  `The student is ${c.name || 'a student'}, age ${c.age || 'unknown'}, in "${c.grade || 'unknown grade'}", following the "${c.curriculum || 'unspecified'}" curriculum. ` +
  `Match vocabulary and depth to that age and curriculum. Reply in ${c.lang === 'ar' ? 'Arabic' : 'English'}.`;

async function gemini(system: string, contents: unknown[], json: boolean): Promise<string | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents,
        generationConfig: { temperature: 0.7, ...(json ? { responseMimeType: 'application/json' } : {}) },
      }),
    });
    if (!r.ok) return null;
    const j = (await r.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    return j.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || null;
  } catch { return null; }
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
    const sys = `You write short mastery-check quizzes. ${who(c)} Return ONLY JSON: an array of exactly 5 objects {"q":string,"options":[4 strings],"answer":index 0-3,"why":short explanation}. Questions must test understanding of the student's session goal at their grade level and curriculum, not trivia.`;
    const t = await gemini(sys, [{ role: 'user', parts: [{ text: `Subject: ${c.subject || 'general'}. Session goal: ${c.goal || 'general review'}. Studied for ${b.minutes ?? 25} minutes.` }] }], true);
    const q = t ? parseQuiz(t) : null;
    return NextResponse.json(q ? { quiz: q, source: 'gemini' } : { quiz: localQuiz(c), source: 'local' });
  }

  if (b.mode === 'plan') {
    const hours = Number(b.plan?.hours) || 2;
    const target = b.plan?.target || c.goal || 'general revision';
    const sys = `You are a study planner. ${who(c)} Produce a clear, time-boxed plan using Pomodoro blocks with short breaks, ordered by priority, ending with a 5-minute recall check. Plain text, no markdown tables.`;
    const t = await gemini(sys, [{ role: 'user', parts: [{ text: `I have ${hours} hours. Cover: ${target}. Subjects: ${c.subject || 'any'}.` }] }], false);
    if (t) return NextResponse.json({ text: t, source: 'gemini' });
    const blocks = Math.max(1, Math.round((hours * 60) / 30));
    const lines = Array.from({ length: blocks }, (_, i) => `${i + 1}. 25 min focus on ${target} (part ${i + 1}) + 5 min break`);
    return NextResponse.json({ text: `${ar ? 'خطة مذاكرة' : 'Study plan'} (${hours}h):\n${lines.join('\n')}\n\nFinish with a 5-minute recall: close your notes and write what you remember.`, source: 'local' });
  }

  const msgs = (b.messages ?? []).slice(-12);
  const sys = `You are a patient personal study companion. ${who(c)} ` + (b.socratic
    ? 'SOCRATIC MODE: never give the final answer directly. Ask one guiding question at a time, give small hints, and confirm when the student reaches the answer.'
    : 'Explain clearly with short steps and one example. Offer a quick check question at the end.');
  const contents = msgs.map((m, i) => {
    const parts: unknown[] = [{ text: m.text }];
    if (b.image && i === msgs.length - 1 && m.role === 'user') parts.push({ inlineData: { mimeType: b.image.mime, data: b.image.data } });
    return { role: m.role === 'ai' ? 'model' : 'user', parts };
  });
  const t = contents.length ? await gemini(sys, contents, false) : null;
  if (t) return NextResponse.json({ text: t, source: 'gemini' });
  const last = msgs[msgs.length - 1]?.text ?? '';
  const text = b.socratic
    ? `Let us think it through together. In your own words, what is the question really asking? What do you already know that connects to "${last.slice(0, 80)}"?`
    : `I am running in offline-coach mode (no Gemini key set), so I cannot solve this directly. Try this: 1) write what is given and what is asked, 2) list the rules or formulas from your ${c.curriculum || 'course'} notes that connect them, 3) attempt the first step and tell me where you get stuck.`;
  return NextResponse.json({ text, source: 'local' });
}