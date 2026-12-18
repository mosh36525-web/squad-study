import { NextResponse } from 'next/server';
import { createRequire } from 'node:module';

export const runtime = 'nodejs';

const require = createRequire(import.meta.url);
const webpush = require('web-push') as {
  setVapidDetails: (subject: string, publicKey: string, privateKey: string) => void;
  sendNotification: (subscription: unknown, payload: string) => Promise<unknown>;
};

export async function POST(req: Request) {
  try {
    const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    const privateKey = process.env.VAPID_PRIVATE_KEY;
    const subject = process.env.VAPID_SUBJECT || 'mailto:admin@squad-study.vercel.app';

    if (!publicKey || !privateKey) {
      return NextResponse.json(
        { error: 'VAPID keys are not configured' },
        { status: 500 }
      );
    }

    webpush.setVapidDetails(subject, publicKey, privateKey);

    const body = await req.json();
    const { subscription, title, message, tag, url, endAt, renotify, requireInteraction } = body;

    if (!subscription || !subscription.endpoint) {
      return NextResponse.json({ error: 'Missing push subscription' }, { status: 400 });
    }

    const payload = JSON.stringify({
      title: title || 'Squad Study',
      body: message || 'حان وقت التركيز!',
      tag: tag || 'squad-study-alert',
      url: url || '/',
      endAt: endAt || null,
      renotify: Boolean(renotify),
      requireInteraction: Boolean(requireInteraction),
      actions: [
        { action: 'open', title: 'افتح الغرفة 🎯' },
        { action: 'dismiss', title: 'إغلاق' },
      ],
    });

    await webpush.sendNotification(subscription, payload);
    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const status = (err as { statusCode?: number })?.statusCode || 500;
    const message = err instanceof Error ? err.message : 'Failed to send push notification';
    return NextResponse.json({ error: message }, { status });
  }
}
