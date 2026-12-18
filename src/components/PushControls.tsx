'use client';

import { useEffect, useState } from 'react';
import { isIosSafariWithoutA2HS, sendTestWebPush, subscribeWebPush } from '@/lib/push';

export function PushControls({ lang = 'ar' }: { lang?: 'ar' | 'en' }) {
  const [status, setStatus] = useState<string>('checking');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string>('');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (isIosSafariWithoutA2HS()) {
      setStatus('ios-a2hs');
      return;
    }
    if (!('Notification' in window)) {
      setStatus('unsupported');
      return;
    }
    setStatus(Notification.permission);
  }, []);

  const onEnable = async () => {
    setBusy(true);
    setNote('');
    const res = await subscribeWebPush();
    setBusy(false);
    if (res.ok) {
      setStatus('granted');
      setNote(lang === 'ar' ? 'تم تفعيل Web Push على هذا الجهاز.' : 'Web Push enabled on this device.');
    } else {
      setNote(res.error || 'Failed to enable push');
      if (typeof Notification !== 'undefined') setStatus(Notification.permission);
    }
  };

  const onTest = async () => {
    setBusy(true);
    setNote('');
    const endAt = Date.now() + 5 * 60 * 1000;
    const res = await sendTestWebPush({
      title: lang === 'ar' ? 'Squad Study · عداد البريك' : 'Squad Study · Break Timer',
      message:
        lang === 'ar'
          ? 'متبقي 05:00 على نهاية البريك — اضغط لفتح الغرفة'
          : '05:00 left in break — tap to open room',
      tag: 'squad-study-break',
      endAt,
      renotify: true,
    });
    setBusy(false);
    setNote(
      res.ok
        ? lang === 'ar'
          ? 'تم إرسال إشعار التجربة.'
          : 'Test push sent.'
        : res.error || 'Test failed'
    );
  };

  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-emerald-400/20 bg-white/5 p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold text-emerald-200">
          {lang === 'ar' ? 'إشعارات الموقع (Web Push)' : 'Website Push (Web Push)'}
        </span>
        <span className="rounded-md bg-black/40 px-2 py-0.5 font-mono text-slate-300">{status}</span>
      </div>

      {status === 'ios-a2hs' && (
        <p className="text-amber-200">
          {lang === 'ar'
            ? 'على آيفون/آيباد: أضف الموقع للشاشة الرئيسية (Add to Home Screen) ثم افتحه من هناك.'
            : 'On iPhone/iPad: Add to Home Screen first, then launch from the icon.'}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={onEnable} className="btn-jade !py-1.5 text-xs">
          {lang === 'ar' ? 'تفعيل الإشعارات' : 'Enable Push'}
        </button>
        <button type="button" disabled={busy} onClick={onTest} className="btn-gold !py-1.5 text-xs">
          {lang === 'ar' ? 'تجربة إشعار + عداد' : 'Test Break Push'}
        </button>
      </div>

      {note && <p className="text-slate-300">{note}</p>}
    </div>
  );
}
