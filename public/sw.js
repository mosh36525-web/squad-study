self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let data = {
    title: 'Squad Study',
    body: 'وقت المذاكرة!',
    url: '/',
    tag: 'squad-study-alert',
    actions: [
      { action: 'open', title: 'افتح الغرفة 🎯' },
      { action: 'dismiss', title: 'لاحقاً' },
    ],
  };

  try {
    if (event.data) {
      data = { ...data, ...event.data.json() };
    }
  } catch (e) {
    if (event.data) {
      data.body = event.data.text();
    }
  }

  const options = {
    body: data.body,
    icon: '/icon.png?v=2',
    badge: '/icon.png?v=2',
    tag: data.tag || 'squad-study-alert',
    renotify: Boolean(data.renotify),
    requireInteraction: Boolean(data.requireInteraction),
    vibrate: data.vibrate || [180, 90, 180],
    data: {
      url: data.url || '/',
      endAt: data.endAt || null,
    },
    actions: data.actions || [
      { action: 'open', title: 'افتح الغرفة 🎯' },
      { action: 'dismiss', title: 'لاحقاً' },
    ],
  };

  event.waitUntil(self.registration.showNotification(data.title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  if (event.action === 'dismiss') return;

  const targetUrl = (event.notification.data && event.notification.data.url) || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
