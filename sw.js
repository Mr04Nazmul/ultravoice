/* UltraVoice service worker — caches the app shell icon asset for repeat visits.
   Scope note: this file is served from the assets path in the hosted preview,
   so the platform may limit its scope; on a root deployment it controls the app. */
self.addEventListener('install', (event) => {
  self.skipWaiting();
});
self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});
self.addEventListener('fetch', (event) => {
  // Network-first for everything: calling state must never be served stale.
  event.respondWith(fetch(event.request).catch(() => caches.match(event.request)));
});
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    try { data = { body: event.data.text() }; } catch (err) { data = {}; }
  }
  const callId = data.call_id || data.callId || '';
  const title = data.title || 'Incoming call';
  const options = {
    body: data.body || 'Someone is calling you',
    icon: self.registration.scope + 'icon.png',
    badge: self.registration.scope + 'icon.png',
    tag: 'incoming-call',
    requireInteraction: true,
    data: { call_id: callId, url: data.url || '' }
  };
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const visible = windows.find((w) => w.visibilityState === 'visible');
    if (visible) {
      if (visible.postMessage) visible.postMessage({ type: 'incoming-call', call_id: callId });
      return;
    }
    await self.registration.showNotification(title, options);
  })());
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const notifData = event.notification.data || {};
  const callId = notifData.call_id || '';
  const targetUrl = notifData.url || ('/?call=' + encodeURIComponent(callId));
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const win of windows) {
      if ('focus' in win) {
        await win.focus();
        if (win.postMessage) win.postMessage({ type: 'incoming-call', call_id: callId });
        return;
      }
    }
    if (self.clients.openWindow) await self.clients.openWindow(targetUrl);
  })());
});
