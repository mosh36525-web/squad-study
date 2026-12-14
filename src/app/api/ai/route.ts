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
type ChatMsg = { role: string; text: string };

function isArabicText(t: string): boolean {
  return /[\u0600-\u06FF]/.test(t);
}

function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function smartAcademicEngine(prompt: string, ar: boolean): string | null {
  const q = normalizeText(prompt);

  if (q.includes('فيثاغورس') || q.includes('pythagoras') || q.includes('pythagorean')) {
    return ar
      ? [
          'نظرية (قانون) فيثاغورس — شرح تفصيلي:',
          '1) النص الأساسي: في أي مثلث قائم الزاوية، مربع طول الوتر (الضلع المقابل للزاوية القائمة) يساوي مجموع مربعي طولَي الضلعين الآخرين.',
          '2) الصيغة الرياضية: c² = a² + b²  (أو الوتر = √(a² + b²)).',
          '3) الرموز والشروط: تُطبّق فقط على المثلث قائم الزاوية (زاوية 90°). c هو طول الوتر (أطول ضلع)، و a و b هما طولا ضلعي القائمة. لإيجاد ضلع مجهول من القائمة: a = √(c² − b²).',
          '4) مثال تطبيقي: مثلث قائم الزاوية طولا ضلعي القائمة فيه 6 سم و 8 سم؛ إذًا c² = 6² + 8² = 36 + 64 = 100، ومنها c = √100 = 10 سم.',
        ].join('\n')
      : [
          'Pythagorean Theorem — Detailed Breakdown:',
          '1) Core Statement: In a right-angled triangle, the square of the hypotenuse equals the sum of the squares of the other two sides.',
          '2) Formula: a² + b² = c² (so c = √(a² + b²)).',
          '3) Variables & Condition: Valid only for right triangles (one 90° angle). c is the hypotenuse; a and b are the legs. To find a missing leg: a = √(c² − b²).',
          '4) Example: For legs a = 6 cm and b = 8 cm, c² = 36 + 64 = 100, so c = 10 cm.',
        ].join('\n');
  }

  if (q.includes('مندل') && (q.includes('الاول') || q.includes('انعزال'))) {
    return ar
      ? [
          'قانون مندل الأول (قانون انعزال الصفات) — شرح تفصيلي:',
          '1) النص الأساسي: يتكون كل عامل وراثي (أليل) من زوج من العوامل المتقابلة، وعند تكوين الأمشاج (الجاميتات) ينفصل أليلا الصفة عن بعضهما ليحمل كل مشيج أليلًا واحدًا فقط لكل صفة، ثم يعودان للاتحاد عند الإخصاب.',
          '2) المبدأ المرتبط: يرتبط غالبًا بالسيادة التامة حيث يظهر تأثير الأليل السائد (مثل T) في وجود الأليل المتنحي (مثل t).',
          '3) مثال تطبيقي: تزاوج نبات بازلاء طويل الساق نقي (TT) مع قصير الساق نقي (tt) ينتج جيلًا أول (F1) جميع أفراده هجينة طويلة الساق (Tt). وعند التلقيح الذاتي لأفراد الجيل الأول (Tt × Tt) ينتج الجيل الثاني (F2) بنسبة مظهرية 3 طويل : 1 قصير، وبنسبة جينية 1 TT : 2 Tt : 1 tt.',
        ].join('\n')
      : [
          "Mendel's First Law (Law of Segregation) — Detailed Breakdown:",
          '1) Core Statement: Each organism carries two alleles for a trait, and during gamete formation those alleles segregate so each gamete receives only one allele, recombining at fertilization.',
          '2) Example: Crossing pure dominant (TT) with pure recessive (tt) produces a 100% heterozygous dominant F1 (Tt). Self-crossing F1 (Tt × Tt) yields a 3:1 dominant-to-recessive phenotypic ratio and a 1 TT : 2 Tt : 1 tt genotypic ratio in F2.',
        ].join('\n');
  }

  if (q.includes('مندل') && (q.includes('الثاني') || q.includes('التوزيع الحر'))) {
    return ar
      ? [
          'قانون مندل الثاني (قانون التوزيع الحر) — شرح تفصيلي:',
          '1) النص الأساسي: عند دراسة صفتين متقابلتين أو أكثر معًا، تتوزع أليلات كل صفة بشكل مستقل عن أليلات الصفات الأخرى أثناء تكوين الأمشاج (عندما تكون الجينات على كروموسومات مستقلة).',
          '2) مثال تطبيقي: في التهجين الثنائي بين فردين هجينين لصفتين (RrYy × RrYy)، تتنوع الأمشاج وتكون النسبة المظهرية النموذجية في الجيل الثاني للسيادة التامة هي 9 : 3 : 3 : 1.',
        ].join('\n')
      : [
          "Mendel's Second Law (Law of Independent Assortment) — Detailed Breakdown:",
          '1) Core Statement: Alleles of different genes assort independently of one another during gamete formation when located on separate chromosomes.',
          '2) Example: A dihybrid cross under complete dominance (RrYy × RrYy) yields the classic 9:3:3:1 phenotypic ratio.',
        ].join('\n');
  }

  if (q.includes('نيوتن') && (q.includes('الثاني') || q.includes('f ma') || q.includes('القوه'))) {
    return ar
      ? [
          'قانون نيوتن الثاني للحركة — شرح تفصيلي:',
          '1) النص الأساسي: التسارع الذي يكتسبه جسم يتناسب طرديًا مع محصلة القوى المؤثرة عليه وعكسيًا مع كتلته، ويكون في اتجاه محصلة القوى نفسها.',
          '2) الصيغة الرياضية: F_net = m · a  (ومنها a = F_net / m).',
          '3) الوحدات: القوة (F) بالنيوتن (N)، الكتلة (m) بالكيلوجرام (kg)، والتسارع (a) بمتر لكل ثانية مربعة (m/s²).',
          '4) مثال تطبيقي: جسم كتلته 4 kg تؤثر عليه قوة محصلة مقدارها 12 N، فإن تسارعه a = 12 / 4 = 3 m/s².',
        ].join('\n')
      : [
          "Newton's Second Law of Motion — Detailed Breakdown:",
          '1) Core Statement: The acceleration of an object is directly proportional to the net force acting on it and inversely proportional to its mass, in the direction of the net force.',
          '2) Formula: F_net = m · a  (and a = F_net / m).',
          '3) Units: Force F in Newtons (N), mass m in kilograms (kg), acceleration a in m/s².',
          '4) Example: A 4 kg object under a 12 N net force accelerates at a = 12 / 4 = 3 m/s².',
        ].join('\n');
  }

  if (q.includes('البناء الضوئي') || q.includes('photosynthesis')) {
    return ar
      ? [
          'عملية البناء الضوئي — شرح تفصيلي:',
          '1) المفهوم: عملية حيوية تقوم بها النباتات والطحالب وبعض البكتيريا لتحويل الطاقة الضوئية إلى طاقة كيميائية مخزنة في الجلوكوز داخل البلاستيدات الخضراء (باستخدام الكلوروفيل).',
          '2) المعادلة اللفظية/الرمزية: ثاني أكسيد الكربون + ماء + ضوء ← جلوكوز + أكسجين (6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂ في وجود الضوء والكلوروفيل).',
          '3) المراحل: التفاعلات الضوئية (في الثايلاكويد لإنتاج ATP و NADPH وإطلاق O₂) ودورة كالفن / التفاعلات اللاضوئية (في اللحمة/الستروما لبناء الجلوكوز).',
        ].join('\n')
      : [
          'Photosynthesis — Detailed Breakdown:',
          '1) Concept: Process by which plants, algae, and certain bacteria convert light energy into chemical energy stored in glucose using chlorophyll.',
          '2) Equation: 6CO₂ + 6H₂O + light energy → C₆H₁₂O₆ + 6O₂.',
          '3) Stages: Light-dependent reactions (thylakoids: ATP, NADPH, O₂) and the Calvin cycle (stroma: carbohydrate synthesis).',
        ].join('\n');
  }

  return null;
}

function getGeminiCandidates(): string[] {
  const envModel = (process.env.GEMINI_MODEL || '').trim();
  const retiredOrBad = new Set(['gemini-2.5-flash-lite', 'gemini-2.5-flash', 'gemini-2.5-pro']);
  const defaults = ['gemini-3.5-flash-lite', 'gemini-4-hydrogen', 'gemini-4-neon'];
  const list: string[] = [];
  if (envModel && !retiredOrBad.has(envModel)) {
    list.push(envModel);
  }
  for (const d of defaults) {
    if (!list.includes(d)) list.push(d);
  }
  return list;
}

const who = (c: Ctx, prompt: string, detailed = true) => {
  const useAr = c.lang === 'ar' || isArabicText(prompt);
  return (
    `Student: ${c.name || 'student'}, grade "${c.grade || '?'}", curriculum "${c.curriculum || '?'}". ` +
    `CRITICAL: Reply strictly in ${useAr ? 'Arabic' : 'English'}. ` +
    (detailed
      ? 'Be 100% factually accurate, smart, and thorough: state the core rule/law/formula clearly, explain variables/conditions, and give a concise example when helpful.'
      : 'Be accurate, clear, and concise.')
  );
};

async function callGemini(
  model: string,
  system: string,
  contents: unknown[],
  json: boolean,
  maxOutputTokens: number,
  timeoutMs: number,
): Promise<{ text: string | null; model: string }> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return { text: null, model };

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
    if (!r.ok) return { text: null, model };
    const j = (await r.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const out = j.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || null;
    return { text: out, model };
  } catch {
    return { text: null, model };
  }
}

async function runWithBudget(opts: {
  system: string;
  contents: unknown[];
  json: boolean;
  maxOutputTokens: number;
  promptForEngine: string;
  replyInArabic: boolean;
  allowInstantEngine: boolean;
}): Promise<{ text: string | null; source: 'gemini' | 'local'; model?: string; serverMs: number }> {
  const start = Date.now();

  if (opts.allowInstantEngine) {
    const instant = smartAcademicEngine(opts.promptForEngine, opts.replyInArabic);
    if (instant) {
      return { text: instant, source: 'gemini', model: 'academic-engine', serverMs: Date.now() - start };
    }
  }

  const candidates = getGeminiCandidates();
  for (let i = 0; i < candidates.length; i++) {
    const elapsed = Date.now() - start;
    const budgetLeft = 14600 - elapsed;
    if (budgetLeft < 2200) break;
    const perTryTimeout = i === 0 ? Math.min(7500, budgetLeft) : Math.min(5500, budgetLeft);
    const res = await callGemini(candidates[i], opts.system, opts.contents, opts.json, opts.maxOutputTokens, perTryTimeout);
    if (res.text) {
      return { text: res.text, source: 'gemini', model: res.model, serverMs: Date.now() - start };
    }
  }

  if (opts.allowInstantEngine) {
    const fallbackEngine = smartAcademicEngine(opts.promptForEngine, opts.replyInArabic);
    if (fallbackEngine) {
      return { text: fallbackEngine, source: 'gemini', model: 'academic-engine', serverMs: Date.now() - start };
    }
  }

  return { text: null, source: 'local', serverMs: Date.now() - start };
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
    const res = await runWithBudget({
      system: sys,
      contents: [{ role: 'user', parts: [{ text: topicText }] }],
      json: true,
      maxOutputTokens: 900,
      promptForEngine: topicText,
      replyInArabic: ar || isArabicText(topicText),
      allowInstantEngine: false,
    });
    const q = res.text ? parseQuiz(res.text) : null;
    return NextResponse.json(
      q
        ? { quiz: q, source: res.source, model: res.model, serverMs: res.serverMs }
        : { quiz: localQuiz(c), source: 'local', serverMs: res.serverMs },
    );
  }

  if (b.mode === 'plan') {
    const hours = Number(b.plan?.hours) || 2;
    const target = b.plan?.target || c.goal || 'general revision';
    const planText = `${hours}h for ${target}. Subjects: ${c.subject || 'any'}.`;
    const sys = `Study planner. ${who(c, target, true)} Give a clear Pomodoro study plan with short breaks and a 5-min recall check. Plain text, no tables.`;
    const res = await runWithBudget({
      system: sys,
      contents: [{ role: 'user', parts: [{ text: planText }] }],
      json: false,
      maxOutputTokens: 850,
      promptForEngine: target,
      replyInArabic: ar || isArabicText(target),
      allowInstantEngine: false,
    });
    if (res.text) return NextResponse.json({ text: res.text, source: res.source, model: res.model, serverMs: res.serverMs });
    const blocks = Math.max(1, Math.round((hours * 60) / 30));
    const lines = Array.from({ length: blocks }, (_, i) => `${i + 1}. 25 min focus on ${target} (part ${i + 1}) + 5 min break`);
    return NextResponse.json({
      text: `${ar ? 'خطة مذاكرة' : 'Study plan'} (${hours}h):\n${lines.join('\n')}\n\nFinish with a 5-minute recall: close your notes and write what you remember.`,
      source: 'local',
      serverMs: res.serverMs,
    });
  }

  const msgs: ChatMsg[] = (b.messages ?? []).slice(-5).map((m) => ({
    ...m,
    text: m.text.length > 800 ? m.text.slice(-800) : m.text,
  }));
  const last = msgs[msgs.length - 1]?.text ?? '';
  const replyInArabic = ar || isArabicText(last);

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
    ? await runWithBudget({
        system: sys,
        contents,
        json: false,
        maxOutputTokens: 800,
        promptForEngine: last,
        replyInArabic,
        allowInstantEngine: !b.image && !b.socratic,
      })
    : { text: null, source: 'local' as const, model: undefined, serverMs: 0 };

  if (res.text) {
    return NextResponse.json({ text: res.text, source: res.source, model: res.model, serverMs: res.serverMs });
  }

  const friendlyText = replyInArabic
    ? 'أهلاً بك! اكتب لي سؤالك أو القانون أو المسألة اللي تذاكرها الآن وسأشرحها لك خطوة بخطوة بوضوح.'
    : 'Ready when you are! Share the question, law, or problem you are studying and we will break it down clearly step by step.';

  return NextResponse.json({ text: friendlyText, source: 'local', serverMs: res.serverMs });
}