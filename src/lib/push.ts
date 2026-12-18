export function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isIosSafariWithoutA2HS(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent.toLowerCase();
  const isIos = /iphone|ipad|ipod/.test(ua);
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    Boolean((window.navigator as unknown as { standalone?: boolean }).standalone);
  return isIos && !isStandalone;
}

export async function subscribeWebPush(): Promise<{
  ok: boolean;
  subscription?: PushSubscriptionJSON;
  error?: string;
}> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !('PushManager' in window)) {
    return { ok: false, error: 'Browser does not support Web Push' };
  }

  if (isIosSafariWithoutA2HS()) {
    return { ok: false, error: 'On iPhone/iPad, add Squad Study to Home Screen first' };
  }

  const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!vapidPublicKey) {
    return { ok: false, error: 'Missing NEXT_PUBLIC_VAPID_PUBLIC_KEY' };
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return { ok: false, error: `Notification permission: ${permission}` };
  }

  const registration = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;

  const existing = await registration.pushManager.getSubscription();
  const sub =
    existing ||
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidPublicKey) as unknown as BufferSource,
    }));

  const json = sub.toJSON();
  window.localStorage.setItem('squad_push_sub_v1', JSON.stringify(json));

  return { ok: true, subscription: json };
}

export async function sendTestWebPush(params: {
  title?: string;
  message?: string;
  tag?: string;
  endAt?: number | null;
  renotify?: boolean;
}): Promise<{ ok: boolean; error?: string }> {
  const raw = window.localStorage.getItem('squad_push_sub_v1');
  if (!raw) {
    return { ok: false, error: 'No push subscription found. Enable Web Push first.' };
  }

  const subscription = JSON.parse(raw);
  const res = await fetch('/api/push/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      subscription,
      title: params.title || 'Squad Study · عداد البريك',
      message: params.message || 'متبقي 05:00 على نهاية البريك — جاهز تكمل؟',
      tag: params.tag || 'squad-study-timer',
      endAt: params.endAt ?? Date.now() + 5 * 60 * 1000,
      renotify: params.renotify ?? true,
      url: '/',
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return { ok: false, error: data.error || 'Push failed' };
  }
  return { ok: true };
}

export async function sendLocalWebPush(input: {
  title: string;
  message: string;
  tag?: string;
  url?: string;
  endAt?: number | null;
  renotify?: boolean;
  requireInteraction?: boolean;
}): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  try {
    const raw = window.localStorage.getItem('squad_push_sub_v1');
    if (!raw) return false;
    const subscription = JSON.parse(raw);
    if (!subscription?.endpoint) return false;

    const res = await fetch('/api/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subscription, ...input }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function syncPushSubscription(params: {
  userCode?: string;
  squadCode?: string;
}): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  try {
    const raw = window.localStorage.getItem('squad_push_sub_v1');
    if (!raw) return false;
    const subscription = JSON.parse(raw);
    if (!subscription?.endpoint) return false;

    const isStandalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    const platform = /iphone|ipad|ipod/i.test(navigator.userAgent)
      ? isStandalone ? 'ios-pwa' : 'ios-safari'
      : /android/i.test(navigator.userAgent)
        ? 'android'
        : 'desktop';

    const res = await fetch('/api/push/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subscription,
        userCode: params.userCode || '',
        squadCode: params.squadCode || '',
        platform,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function sendSquadWebPush(input: {
  squadCode: string;
  title: string;
  message: string;
  tag?: string;
  url?: string;
  endAt?: number | null;
  renotify?: boolean;
  requireInteraction?: boolean;
  excludeSelf?: boolean;
}): Promise<boolean> {
  if (typeof window === 'undefined' || !input.squadCode) return false;
  try {
    let excludeEndpoint = '';
    if (input.excludeSelf) {
      const raw = window.localStorage.getItem('squad_push_sub_v1');
      if (raw) excludeEndpoint = JSON.parse(raw)?.endpoint || '';
    }

    const res = await fetch('/api/push/squad', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...input, excludeEndpoint }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
