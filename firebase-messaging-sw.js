self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { notification: { title: 'Action × Say', body: event.data ? event.data.text() : '' } };
  }

  const notif = payload.notification || {};
  const title = notif.title || 'Action × Say';
  const body = notif.body || 'Bạn có thông báo mới từ Action × Say.';
  const targetUrl = payload.fcmOptions?.link || payload.data?.url || '/';

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: './assets/logo.png',
      badge: './assets/logo.png',
      vibrate: [120, 60, 120],
      data: { url: targetUrl }
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification?.data?.url || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.navigate?.(targetUrl);
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});