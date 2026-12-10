'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import {
  BookOpen,
  Mail,
  LockKeyhole,
  ArrowRight,
  UserRound,
  Eye,
  EyeOff,
  Sparkles,
} from 'lucide-react';

function localizeAuthError(rawMessage: string): string {
  const msg = rawMessage.toLowerCase();
  if (msg.includes('invalid login credentials')) {
    return 'البريد الإلكتروني أو كلمة المرور غير صحيحة. تأكد من البيانات أو أنشئ حسابًا جديدًا.';
  }
  if (msg.includes('email not confirmed')) {
    return 'بريدك الإلكتروني لم يُؤكَّد بعد. تحقق من صندوق الوارد أو البريد العشوائي.';
  }
  if (msg.includes('user already registered') || msg.includes('already exists')) {
    return 'هذا البريد الإلكتروني مسجل بالفعل. جرّب تسجيل الدخول مباشرة.';
  }
  if (msg.includes('password should be at least')) {
    return 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.';
  }
  if (msg.includes('invalid email')) {
    return 'صيغة البريد الإلكتروني غير صحيحة.';
  }
  return rawMessage || 'تعذر إتمام العملية، حاول مرة أخرى.';
}

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [signup, setSignup] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);

  const demoEmail = process.env.NEXT_PUBLIC_DEMO_EMAIL || '';
  const demoPassword = process.env.NEXT_PUBLIC_DEMO_PASSWORD || '';
  const hasDemoPreset = Boolean(demoEmail && demoPassword);

  function fillDemoAccount() {
    if (!hasDemoPreset) return;
    setSignup(false);
    setError('');
    setSuccess('');
    setEmail(demoEmail);
    setPassword(demoPassword);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setSuccess('');

    const supabase = createClient();
    if (!supabase) {
      setError('أضف بيانات Supabase إلى ملف .env.local أو متغيرات Vercel أولاً.');
      setBusy(false);
      return;
    }

    const cleanEmail = email.trim();
    const result = signup
      ? await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: { data: { full_name: name.trim() } },
        })
      : await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });

    if (result.error) {
      setError(localizeAuthError(result.error.message));
      setBusy(false);
      return;
    }

    if (signup && !result.data.session) {
      setSuccess('تم إنشاء الحساب بنجاح. تحقق من بريدك الإلكتروني لتأكيده ثم سجّل الدخول.');
      setBusy(false);
      return;
    }

    router.replace('/');
    router.refresh();
  }

  return (
    <main className="min-h-screen grid place-items-center p-4 sm:p-6">
      <div className="glass rounded-3xl p-6 sm:p-8 w-full max-w-md min-w-0">
        <Link href="/" className="inline-flex items-center gap-3 mb-7">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-200 to-amber-600 text-slate-900 grid place-items-center shrink-0">
            <BookOpen />
          </div>
          <b className="text-xl whitespace-nowrap">
            Squad <span className="gold-text">Study</span>
          </b>
        </Link>

        <h1 className="text-2xl font-extrabold">{signup ? 'أنشئ حسابك' : 'مرحباً بعودتك'}</h1>
        <p className="muted text-sm mt-2 mb-6">
          {signup ? 'ابدأ رحلتك الدراسية مع فريقك.' : 'سجّل الدخول وتابع رحلتك الدراسية.'}
        </p>

        {hasDemoPreset && !signup && (
          <button
            type="button"
            onClick={fillDemoAccount}
            className="w-full mb-4 rounded-xl py-2.5 px-3 text-xs text-amber-200 border border-amber-300/25 bg-amber-300/10 hover:bg-amber-300/15 flex items-center justify-center gap-2 transition-colors"
          >
            <Sparkles size={14} className="shrink-0" />
            <span>ملء بيانات الحساب التجريبي السريع</span>
          </button>
        )}

        <form onSubmit={submit} className="space-y-4">
          {signup && (
            <label className="block text-xs">
              الاسم
              <div className="relative mt-2">
                <UserRound
                  size={16}
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 muted"
                />
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="field pr-10"
                  placeholder="اسمك الكامل"
                />
              </div>
            </label>
          )}

          <label className="block text-xs">
            البريد الإلكتروني
            <div className="relative mt-2">
              <Mail
                size={16}
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 muted"
              />
              <input
                required
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="field pr-10"
                placeholder="you@example.com"
              />
            </div>
          </label>

          <label className="block text-xs">
            كلمة المرور
            <div className="relative mt-2">
              <LockKeyhole
                size={16}
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 muted"
              />
              <input
                required
                minLength={6}
                type={showPassword ? 'text' : 'password'}
                autoComplete={signup ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="field pr-10 pl-10"
                placeholder="6 أحرف على الأقل"
              />
              <button
                type="button"
                aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                onClick={() => setShowPassword((v) => !v)}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </label>

          {error && <p className="text-xs text-rose-300 leading-5">{error}</p>}
          {success && <p className="text-xs text-teal-200 leading-5">{success}</p>}

          <button type="submit" disabled={busy} className="gold-button w-full rounded-xl py-3">
            {busy ? 'جارٍ التنفيذ...' : signup ? 'إنشاء حساب' : 'تسجيل الدخول'}
          </button>
        </form>

        <p className="text-xs muted text-center mt-6">
          {signup ? 'لديك حساب بالفعل؟' : 'ليس لديك حساب؟'}{' '}
          <button
            type="button"
            onClick={() => {
              setSignup(!signup);
              setError('');
              setSuccess('');
            }}
            className="text-amber-200 font-bold"
          >
            {signup ? 'تسجيل الدخول' : 'إنشاء حساب جديد'}
          </button>
        </p>

        <Link href="/" className="text-xs muted flex justify-center items-center gap-2 mt-5">
          <ArrowRight size={13} /> العودة للرئيسية
        </Link>
      </div>
    </main>
  );
}