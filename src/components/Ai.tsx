/* eslint-disable @next/next/no-img-element */
'use client';
import { useEffect, useRef, useState } from 'react';
import type { AiCtx, QItem } from '@/lib/types';
import { callAi } from '@/lib/aiClient';
import { fileToDataUrl } from '@/lib/img';

type M = { role: 'user' | 'ai'; text: string; img?: string };

export function AiPanel({ ctx }: { ctx: AiCtx }) {
  const [tab, setTab] = useState<'chat' | 'plan'>('chat');
  const [msgs, setMsgs] = useState<M[]>([{ role: 'ai', text: `Hi ${ctx.name}! Ask me anything, or snap a photo of a problem and we will work through it together.` }]);
  const [input, setInput] = useState('');
  const [img, setImg] = useState('');
  const [soc, setSoc] = useState(false);
  const [busy, setBusy] = useState(false);
  const [hours, setHours] = useState('2');
  const [target, setTarget] = useState('');
  const [plan, setPlan] = useState('');
  const [src, setSrc] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs]);

  async function send() {
    if ((!input.trim() && !img) || busy) return;
    const next: M[] = [...msgs, { role: 'user', text: input.trim() || 'Help me with this image.', img }];
    setMsgs(next); setInput(''); setBusy(true);
    const r = await callAi({
      mode: 'chat', ctx, socratic: soc,
      messages: next.slice(-12).map((m) => ({ role: m.role, text: m.text })),
      image: img ? { mime: 'image/jpeg', data: img.split(',')[1] } : null,
    });
    setImg(''); setBusy(false); setSrc(r.source ?? '');
    setMsgs((m) => [...m, { role: 'ai', text: r.text ?? '…' }]);
  }
  async function makePlan() {
    setBusy(true);
    const r = await callAi({ mode: 'plan', ctx, plan: { hours, target } });
    setBusy(false); setSrc(r.source ?? ''); setPlan(r.text ?? '');
  }

  return (
    <div className="flex h-full min-h-[60vh] flex-col">
      <div className="mb-3 flex items-center gap-2">
        <button className={tab === 'chat' ? 'btn-violet' : 'btn-ghost'} onClick={() => setTab('chat')}>💬 Chat</button>
        <button className={tab === 'plan' ? 'btn-violet' : 'btn-ghost'} onClick={() => setTab('plan')}>🗓️ Planner</button>
        {src && <span className="chip ms-auto">{src === 'gemini' ? '✨ Gemini' : '🧭 Offline coach'}</span>}
      </div>
      {tab === 'chat' ? (
        <>
          <div className="glass flex-1 space-y-2 overflow-y-auto rounded-2xl p-3 text-sm">
            {msgs.map((m, i) => (
              <div key={i} className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-3 py-2 ${m.role === 'user' ? 'ms-auto bg-cyan-500/20' : 'bg-white/5'}`}>
                {m.img && <img src={m.img} alt="" className="mb-2 max-h-40 rounded-lg" />}
                {m.text}
              </div>
            ))}
            {busy && <p className="text-slate-400">Thinking…</p>}
            <div ref={end} />
          </div>
          <label className="mt-2 flex items-center gap-2 text-xs text-slate-300"><input type="checkbox" checked={soc} onChange={(e) => setSoc(e.target.checked)} /> Socratic mode: guide me with questions instead of giving answers</label>
          <div className="mt-2 flex gap-2">
            <button className="btn-ghost" onClick={() => file.current?.click()}>{img ? '🖼️✓' : '🖼️'}</button>
            <input ref={file} hidden type="file" accept="image/*" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setImg(await fileToDataUrl(f, 1024)); }} />
            <input className="input" value={input} placeholder="Ask a question…" onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void send(); }} />
            <button className="btn-violet" disabled={busy} onClick={() => void send()}>Send</button>
          </div>
        </>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <input className="input" type="number" min={0.5} step={0.5} value={hours} onChange={(e) => setHours(e.target.value)} placeholder="Hours" />
            <input className="input col-span-2" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="What do you need to cover? (e.g. Physics exam Friday)" />
          </div>
          <button className="btn-jade" disabled={busy} onClick={() => void makePlan()}>{busy ? 'Planning…' : 'Build my plan'}</button>
          {plan && <div className="glass whitespace-pre-wrap rounded-2xl p-3 text-sm">{plan}</div>}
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
        <p className="text-lg font-semibold text-emerald-300">Score: {score}/{qs.length} {score === qs.length ? '🏆' : score >= qs.length / 2 ? '👏' : '💪 Review the explanations and try again tomorrow.'}</p>
      )}
    </div>
  );
}