'use client';

import { useEffect, useState } from 'react';
import { isIosSafariWithoutA2HS, subscribeWebPush } from '@/lib/push';

const DISMISS_KEY = 'squad_push_prompt_dismissed_v1';

export function PushAutoPrompt({ lang = 'ar' }: { lang?: 'ar' | 'en' }) {
  const [visible, setVisible] = useState(false);
  const [iosNeedsA2HS, setIosNeedsA2HS] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.localStorage.getItem(DISMISS_KEY) === '1') return;

    if (isIosSafariWithoutA2HS()) {
      setIosNeedsA2HS(true);
      setVisible(true);
      return;
    }

    if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
      return;
    }

    if (Notification.permission === 'default') {
      const t = setTimeout(() => setVisible(true), 1200);
      return () => clearTimeout(t);
    }
  }, []);

  const handleDismiss = () => {
    window.localStorage.setItem(DISMISS_KEY, '1');
    setVisible(false);
  };

  const handleEnable = async () => {
    setBusy(true);
    setError('');
    const res = await subscribeWebPush();
    setBusy(false);

    if (res.ok) {
      window.localStorage.setItem(DISMISS_KEY, '1');
      setVisible(false);
    } else {
      setError(
        lang === 'ar'
          ? res.error || 'تعذر تفعيل الإشعارات'
          : res.error || 'Could not enable notifications'
      );
    }
  };

  if (!visible) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-md rounded-2xl border border-emerald-400/30 bg-slate-950/95 p-4 text-xs text-slate-100 shadow-2xl backdrop-blur">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-emerald-300">
            {lang === 'ar' ? 'تفعيل إشعارات Squad Study' : 'Enable Squad Study Alerts'}
          </p>
          <p className="mt-1 leading-relaxed text-slate-300">
            {iosNeedsA2HS
              ? lang === 'ar'
                ? 'على آيفون/آيباد: اضغط Share ثم Add to Home Screen وافتح الموقع من الأيقونة لتصلك إشعارات البريك.'
                : 'On iPhone/iPad: tap Share → Add to Home Screen, then open from the icon to receive break alerts.'
              : lang === 'ar'
                ? 'عشان يوصلك تنبيه أول ما البريك يبدأ أو يخلص حتى لو قافل المتصفح.'
                : 'Get notified when breaks start or end even when the browser is closed.'}
          </p>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          className="rounded-lg px-2 py-1 text-slate-400 hover:bg-white/10 hover:text-white"
          aria-label="Close"
        >
          ✕
        </button>
      </div>

      {error && <p className="mt-2 text-amber-300">{error}</p>}

      <div className="mt-3 flex items-center gap-2">
        {!iosNeedsA2HS && (
          <button
            type="button"
            disabled={busy}
            onClick={handleEnable}
            className="btn-jade flex-1 !py-2 text-xs font-semibold"
          >
            {busy
              ? lang === 'ar'
                ? 'جاري التفعيل...'
                : 'Enabling...'
              : lang === 'ar'
                ? 'تفعيل الآن'
                : 'Enable Now'}
          </button>
        )}
        <button
          type="button"
          onClick={handleDismiss}
          className="rounded-xl border border-white/15 px-3 py-2 text-xs text-slate-300 hover:bg-white/10"
        >
          {lang === 'ar' ? 'لاحقاً' : 'Later'}
        </button>
      </div>
    </div>
  );
}
