/* eslint-disable @next/next/no-img-element */
'use client';
import { useEffect, useRef, useState } from 'react';
import type { AiCtx, QItem } from '@/lib/types';
import { callAi } from '@/lib/aiClient';
import { fileToDataUrl } from '@/lib/img';

type M = { role: 'user' | 'ai'; text: string; img?: string; sec?: number };

function formatCleanText(raw: string): string {
  return raw
    .replace(/\$\$/g, '')
    .replace(/\$/g, '')
    .replace(/\\pi/g, 'π')
    .replace(/\\approx/g, '≈')
    .replace(/\\times/g, '×')
    .replace(/\\text\{([^}]*)\}/g, '$1')
    .replace(/\^2/g, '²')
    .replace(/\^3/g, '³')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*/g, '')
    .trim();
}

const QUICK_PROMPTS = [
  'اشرح قانون فيثاغورس مع مثال',
  'اديني قانون مساحة الدائرة ومحيطها',
  'طب لو غيّرنا المعطيات، اعطني مثال تاني',
];

export function AiPanel({ ctx }: { ctx: AiCtx }) {
  const storageKey = `squad_study_ai_chat_${ctx.subject || 'all'}_${ctx.lang || 'auto'}`;
  const welcomeMsg: M = {
    role: 'ai',
    text: `أهلاً ${ctx.name}! نقدر نفتح نقاش متواصل في أي قانون أو مسألة؛ اسألني وكمّل معي خطوة بخطوة.`,
  };

  const [tab, setTab] = useState<'chat' | 'plan'>('chat');
  const [msgs, setMsgs] = useState<M[]>([welcomeMsg]);
  const [input, setInput] = useState('');
  const [img, setImg] = useState('');
  const [soc, setSoc] = useState(false);
  const [busy, setBusy] = useState(false);
  const [liveSec, setLiveSec] = useState(0);
  const [lastSec, setLastSec] = useState<number | null>(null);
  const [hours, setHours] = useState('2');
  const [target, setTarget] = useState('');
  const [plan, setPlan] = useState('');
  const [planSec, setPlanSec] = useState<number | null>(null);
  const [src, setSrc] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved) as M[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setMsgs(parsed.slice(-20));
          return;
        }
      }
    } catch {
      // ignore storage errors
    }
    setMsgs([{ role: 'ai', text: `أهلاً ${ctx.name}! نقدر نفتح نقاش متواصل في أي قانون أو مسألة؛ اسألني وكمّل معي خطوة بخطوة.` }]);
  }, [storageKey, ctx.name]);

  useEffect(() => {
    try {
      const compact = msgs.slice(-20).map(({ role, text, sec }) => ({ role, text, sec }));
      window.localStorage.setItem(storageKey, JSON.stringify(compact));
    } catch {
      // ignore storage quota errors
    }
  }, [msgs, storageKey]);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth' });
  }, [msgs, busy]);

  useEffect(() => {
    if (!busy) {
      setLiveSec(0);
      return;
    }
    const start = performance.now();
    setLiveSec(0);
    const id = window.setInterval(() => {
      setLiveSec(Number(((performance.now() - start) / 1000).toFixed(1)));
    }, 100);
    return () => window.clearInterval(id);
  }, [busy]);

  function resetDiscussion() {
    if (busy) return;
    const fresh: M[] = [{ role: 'ai', text: `بدأنا نقاشًا جديدًا يا ${ctx.name}! عن إيه تحب نتكلم دلوقتي؟` }];
    setMsgs(fresh);
    setLastSec(null);
    try {
      window.localStorage.removeItem(storageKey);
    } catch {
      // ignore
    }
  }

  async function sendWithText(customText?: string) {
    const textToSend = (customText ?? input).trim();
    if ((!textToSend && !img) || busy) return;
    const userMsg: M = { role: 'user', text: textToSend || 'ساعدني في حل هذا السؤال من الصورة.', img };
    const next: M[] = [...msgs, userMsg];
    setMsgs(next);
    if (!customText) setInput('');
    setImg('');
    setBusy(true);

    const r = await callAi({
      mode: 'chat',
      ctx,
      socratic: soc,
      messages: next.slice(-12).map((m) => ({ role: m.role, text: m.text })),
      image: userMsg.img ? { mime: 'image/jpeg', data: userMsg.img.split(',')[1] } : null,
    });

    setBusy(false);
    setSrc(r.source ?? '');
    if (typeof r.elapsedSec === 'number') setLastSec(r.elapsedSec);
    const cleanReply = formatCleanText(r.text || 'لم يصل رد واضح، جرّب إعادة السؤال.');
    setMsgs((m) => [...m, { role: 'ai', text: cleanReply, sec: r.elapsedSec }]);
  }

  async function makePlan() {
    if (busy) return;
    setBusy(true);
    const r = await callAi({ mode: 'plan', ctx, plan: { hours, target } });
    setBusy(false);
    setSrc(r.source ?? '');
    setPlan(formatCleanText(r.text ?? ''));
    if (typeof r.elapsedSec === 'number') setPlanSec(r.elapsedSec);
  }

  return (
    <div className="flex h-full min-h-[60vh] flex-col">
      <div className="mb-2.5 flex flex-wrap items-center gap-2">
        <button className={tab === 'chat' ? 'btn-violet' : 'btn-ghost'} onClick={() => setTab('chat')}>💬 Chat</button>
        <button className={tab === 'plan' ? 'btn-violet' : 'btn-ghost'} onClick={() => setTab('plan')}>🗓️ Planner</button>
        {tab === 'chat' && (
          <button type="button" className="btn-ghost text-xs" disabled={busy} onClick={resetDiscussion}>
            🔄 نقاش جديد
          </button>
        )}
        <div className="ms-auto flex items-center gap-1.5">
          {busy && (
            <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/30 bg-cyan-500/15 px-2.5 py-0.5 font-mono text-xs tabular-nums text-cyan-200">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-cyan-300" />
              ⏱️ {liveSec.toFixed(1)}s
            </span>
          )}
          {!busy && lastSec !== null && tab === 'chat' && (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-xs tabular-nums text-emerald-200">
              ⚡ {lastSec.toFixed(2)}s
            </span>
          )}
          {src && <span className="chip">{src === 'gemini' ? '✨ Gemini' : '🧭 Offline coach'}</span>}
        </div>
      </div>

      {tab === 'chat' ? (
        <>
          <div className="mb-2 flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((qp) => (
              <button
                key={qp}
                type="button"
                disabled={busy}
                onClick={() => void sendWithText(qp)}
                className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-slate-200 transition hover:border-cyan-400/40 hover:bg-cyan-500/10 disabled:opacity-50"
              >
                {qp}
              </button>
            ))}
          </div>

          <div className="glass flex-1 space-y-3 overflow-y-auto rounded-2xl p-3.5 text-sm leading-relaxed">
            {msgs.map((m, i) => (
              <div
                key={i}
                className={`max-w-[92%] whitespace-pre-wrap rounded-2xl border px-3.5 py-2.5 ${
                  m.role === 'user'
                    ? 'ms-auto border-cyan-400/25 bg-cyan-500/15 text-slate-100'
                    : 'border-white/10 bg-slate-900/70 text-slate-100 shadow-sm'
                }`}
              >
                {m.img && <img src={m.img} alt="" className="mb-2 max-h-40 rounded-lg" />}
                <div className="leading-7">{m.text}</div>
                {m.role === 'ai' && typeof m.sec === 'number' && (
                  <div className="mt-2 flex justify-end border-t border-white/5 pt-1.5">
                    <span className="inline-flex items-center gap-1 rounded-md bg-white/5 px-2 py-0.5 font-mono text-[11px] tabular-nums text-slate-300">
                      ⏱️ {m.sec.toFixed(2)}s
                    </span>
                  </div>
                )}
              </div>
            ))}
            {busy && (
              <div className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-slate-900/70 px-3.5 py-2 text-xs text-slate-300">
                <span className="h-2 w-2 animate-ping rounded-full bg-violet-400" />
                <span>جاري تحضير الشرح…</span>
                <span className="rounded bg-violet-500/20 px-1.5 py-0.5 font-mono tabular-nums text-violet-200">
                  {liveSec.toFixed(1)}s
                </span>
              </div>
            )}
            <div ref={end} />
          </div>

          <label className="mt-2 flex items-center gap-2 text-xs text-slate-300">
            <input type="checkbox" checked={soc} onChange={(e) => setSoc(e.target.checked)} />
            الوضع السقراطي: وجّهني بأسئلة وتلميحات بدل إعطاء الحل مباشرة
          </label>

          <div className="mt-2 flex gap-2">
            <button className="btn-ghost" onClick={() => file.current?.click()}>{img ? '🖼️✓' : '🖼️'}</button>
            <input ref={file} hidden type="file" accept="image/*" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setImg(await fileToDataUrl(f, 1024)); }} />
            <input className="input" value={input} placeholder="كمّل نقاشك أو اسأل قانونًا جديدًا…" onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void sendWithText(); }} />
            <button className="btn-violet" disabled={busy} onClick={() => void sendWithText()}>Send</button>
          </div>
        </>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <input className="input" type="number" min={0.5} step={0.5} value={hours} onChange={(e) => setHours(e.target.value)} placeholder="Hours" />
            <input className="input col-span-2" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="What do you need to cover? (e.g. Physics exam Friday)" />
          </div>
          <div className="flex items-center gap-2">
            <button className="btn-jade" disabled={busy} onClick={() => void makePlan()}>
              {busy ? `Planning… (${liveSec.toFixed(1)}s)` : 'Build my plan'}
            </button>
            {!busy && planSec !== null && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-xs tabular-nums text-emerald-200">
                ⚡ {planSec.toFixed(2)}s
              </span>
            )}
          </div>
          {plan && <div className="glass whitespace-pre-wrap rounded-2xl p-3.5 text-sm leading-7">{plan}</div>}
        </div>
      )}
    </div>
  );
}

export function Quiz({ ctx, minutes, onDone }: { ctx: AiCtx; minutes: number; onDone: (score: number, total: number) => void }) {
  const [qs, setQs] = useState<QItem[] | null>(null);
  const [ans, setAns] = useState<number[]>([]);
  const [done, setDone] = useState(false);
  const [note, setNote] = useState('');
  useEffect(() => {
    let on = true;
    void callAi({ mode: 'quiz', ctx, minutes }).then((r) => { if (on) { setQs(r.quiz ?? []); setNote(r.text ?? ''); } });
    return () => { on = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!qs) return <p className="py-10 text-center text-slate-400">Preparing questions about {ctx.goal || ctx.subject || 'your session'}…</p>;
  if (qs.length === 0) return <p className="py-10 text-center text-slate-400">{note || 'No questions available right now.'}</p>;
  const score = qs.filter((q, i) => ans[i] === q.answer).length;
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-400">Goal: <b className="text-slate-200">{ctx.goal || 'general review'}</b> · {ctx.subject || 'any subject'} · {ctx.grade}</p>
      {qs.map((q, i) => (
        <div key={i} className="glass rounded-2xl p-3">
          <p className="mb-2 font-medium">{i + 1}. {q.q}</p>
          <div className="grid gap-1.5">
            {q.options.map((o, j) => {
              const picked = ans[i] === j;
              const show = done && (j === q.answer || picked);
              const cls = show ? (j === q.answer ? 'border-emerald-400 bg-emerald-400/15' : 'border-rose-400 bg-rose-400/15') : picked ? 'border-cyan-400 bg-cyan-400/15' : 'border-white/10 bg-white/5';
              return <button key={j} disabled={done} onClick={() => setAns((a) => { const n = [...a]; n[i] = j; return n; })} className={`rounded-xl border px-3 py-2 text-start text-sm transition ${cls}`}>{o}</button>;
            })}
          </div>
          {done && <p className="mt-2 text-xs text-amber-200">{q.why}</p>}
        </div>
      ))}
      {!done ? (
        <button className="btn-jade" disabled={ans.filter((a) => a !== undefined).length < qs.length} onClick={() => { setDone(true); onDone(score, qs.length); }}>Check my answers</button>
      ) : (
        <p className="text-lg font-semibold text-emerald-300">Score: {score}/{qs.length} {score === qs.length ? '🏆' : score >= qs.length / 2 ? '👍' : '💪 Review the explanations and try again tomorrow.'}</p>
      )}
    </div>
  );
}