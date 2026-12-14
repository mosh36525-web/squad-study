'use client';
import { useRef, useState } from 'react';
import type { Profile } from '@/lib/types';
import { tr, type Lang } from '@/lib/i18n';
import { fetchProfile, pushProfile, rand4, uploadAvatar } from '@/lib/db';
import { fileToDataUrl } from '@/lib/img';
import { Av } from './ui';

const PRESETS = ['🦊', '🐼', '🦉', '🐯', '🦄', '🐸', '🚀', '🌙'];
const GRADES = [
  'KG',
  'Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5', 'Grade 6',
  'Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12',
  'Year 10', 'Year 11', 'Year 12', 'University',
];

const STAGES = [
  { id: 'primary', ar: 'ابتدائي', en: 'Primary' },
  { id: 'middle', ar: 'إعدادي / متوسط', en: 'Middle' },
  { id: 'high', ar: 'ثانوي', en: 'High School' },
  { id: 'uni', ar: 'جامعي', en: 'University' },
];

const LEVELS = [
  { id: 'beginner', ar: 'مبتدئ / تأسيسي', en: 'Beginner' },
  { id: 'intermediate', ar: 'متوسط', en: 'Intermediate' },
  { id: 'advanced', ar: 'متقدم', en: 'Advanced' },
  { id: 'honors', ar: 'تفوق وقدرات', en: 'Honors / Prep' },
];

export default function Onboarding({ lang, setLang, onDone }: { lang: Lang; setLang: (l: Lang) => void; onDone: (p: Profile) => void }) {
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [stage, setStage] = useState('high');
  const [level, setLevel] = useState('intermediate');
  const [grade, setGrade] = useState('');
  const [curr, setCurr] = useState('');
  const [subs, setSubs] = useState('');
  const [emoji, setEmoji] = useState('🦊');
  const [photo, setPhoto] = useState('');
  const [restore, setRestore] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const T = (k: Parameters<typeof tr>[1]) => tr(lang, k);

  function composeGrade(): string {
    const stageObj = STAGES.find((s) => s.id === stage);
    const stageLabel = stageObj ? (lang === 'ar' ? stageObj.ar : stageObj.en) : '';
    const g = grade.trim();
    if (!g) return stageLabel;
    if (stageLabel && !g.toLowerCase().includes(stageLabel.toLowerCase())) {
      return `${stageLabel} · ${g}`;
    }
    return g;
  }

  function composeCurriculum(): string {
    const lvlObj = LEVELS.find((l) => l.id === level);
    const lvlLabel = lvlObj ? (lang === 'ar' ? lvlObj.ar : lvlObj.en) : '';
    const c = curr.trim();
    if (c && lvlLabel) return `${c} (${lvlLabel})`;
    return c || lvlLabel;
  }

  async function create() {
    const finalGrade = composeGrade();
    if (!name.trim() || !finalGrade) {
      setErr(lang === 'ar' ? 'أدخل الاسم والمرحلة أو السنة الدراسية للمتابعة.' : 'Add your name and school stage/year to continue.');
      return;
    }
    setBusy(true);
    let code = 'SQD-' + rand4();
    for (let i = 0; i < 5 && (await fetchProfile(code)); i++) code = 'SQD-' + rand4();
    let avatar = 'emoji:' + emoji;
    if (photo) {
      avatar = (await uploadAvatar(code, photo)) ?? photo;
    }
    const p: Profile = {
      code,
      name: name.trim(),
      age: Number(age) || 0,
      grade: finalGrade,
      curriculum: composeCurriculum(),
      subjects: subs.split(',').map((s) => s.trim()).filter(Boolean),
      avatar,
      xp: 0,
      coins: 0,
      streak: 0,
      lastStudy: '',
      squadId: null,
      squadName: '',
      buddy: '',
      badge: '',
      owned: [],
    };
    const res = await pushProfile(p);
    setBusy(false);
    if (!res.ok) {
      setErr(res.err || 'Failed to save profile.');
      return;
    }
    onDone(p);
  }

  async function doRestore() {
    setBusy(true);
    const p = await fetchProfile(restore.trim().toUpperCase());
    setBusy(false);
    if (p) onDone(p);
    else setErr(lang === 'ar' ? 'لم نجد هذا الرمز، أو أن Supabase غير مفعّل.' : 'No student found with that code (or Supabase is not configured).');
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-xl items-center p-4">
      <div className="glass pop w-full rounded-[2rem] p-6 sm:p-8">
        <div className="mb-5 flex items-start justify-between">
          <div>
            <h1 className="bg-gradient-to-r from-emerald-300 via-cyan-300 to-amber-300 bg-clip-text text-3xl font-extrabold text-transparent">{T('welcome')}</h1>
            <p className="mt-1 text-sm text-slate-400">{T('tagline')}</p>
          </div>
          <button className="btn-ghost" onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}>{lang === 'en' ? 'عربي' : 'EN'}</button>
        </div>

        <div className="mb-4 flex items-center gap-3">
          <Av src={photo || 'emoji:' + emoji} size={64} />
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((e) => (
              <button key={e} type="button" onClick={() => { setEmoji(e); setPhoto(''); }} className={`h-9 w-9 rounded-full text-lg transition hover:scale-110 ${!photo && emoji === e ? 'bg-cyan-400/25 ring-2 ring-cyan-400' : 'bg-white/5'}`}>{e}</button>
            ))}
            <button type="button" className="btn-ghost !py-1" onClick={() => file.current?.click()}>📷</button>
            <input ref={file} type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) setPhoto(await fileToDataUrl(f, 256)); }} />
          </div>
        </div>

        <div className="mb-3 space-y-2">
          <p className="text-xs font-medium text-slate-300">{lang === 'ar' ? 'المرحلة الدراسية' : 'Academic Stage'}</p>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {STAGES.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStage(s.id)}
                className={`rounded-xl border px-2.5 py-2 text-xs font-medium transition ${stage === s.id ? 'border-emerald-400 bg-emerald-400/20 text-white' : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'}`}
              >
                {lang === 'ar' ? s.ar : s.en}
              </button>
            ))}
          </div>
        </div>

        <div className="mb-4 space-y-2">
          <p className="text-xs font-medium text-slate-300">{lang === 'ar' ? 'مستوى الطالب الحالي' : 'Current Student Level'}</p>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {LEVELS.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => setLevel(l.id)}
                className={`rounded-xl border px-2.5 py-2 text-xs font-medium transition ${level === l.id ? 'border-cyan-400 bg-cyan-400/20 text-white' : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'}`}
              >
                {lang === 'ar' ? l.ar : l.en}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <input className="input col-span-2" placeholder={T('name')} value={name} onChange={(e) => setName(e.target.value)} />
          <input className="input" type="number" min={4} max={99} placeholder={T('age')} value={age} onChange={(e) => setAge(e.target.value)} />
          <input className="input col-span-3 sm:col-span-1" list="grades" placeholder={T('grade')} value={grade} onChange={(e) => setGrade(e.target.value)} />
          <datalist id="grades">{GRADES.map((g) => <option key={g} value={g} />)}</datalist>
          <input className="input col-span-3 sm:col-span-2" placeholder={T('curriculum')} value={curr} onChange={(e) => setCurr(e.target.value)} />
          <input className="input col-span-3" placeholder={T('subjects')} value={subs} onChange={(e) => setSubs(e.target.value)} />
        </div>

        {err && <p className="mt-3 text-sm text-amber-300">{err}</p>}
        <button type="button" className="btn-jade mt-4 w-full !py-3" disabled={busy} onClick={create}>{T('start')}</button>
        <div className="mt-5 border-t border-white/10 pt-4">
          <p className="mb-2 text-xs text-slate-400">{T('restore')}</p>
          <div className="flex gap-2">
            <input className="input" placeholder="SQD-XXXX" value={restore} onChange={(e) => setRestore(e.target.value)} />
            <button type="button" className="btn-ghost" disabled={busy || !restore.trim()} onClick={doRestore}>{T('restoreBtn')}</button>
          </div>
        </div>
      </div>
    </main>
  );
}