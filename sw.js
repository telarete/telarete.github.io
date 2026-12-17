// Telarete notifications (v18.54). A push arrives with no text; this asks the Telarete script what to show, then shows it.
const EXEC = 'https://script.google.com/macros/s/AKfycbzq1JcRde_VtUjWuj3l9iB9ySR1NCXTrwjDUD20bIGUsvs0T2JKcvkxMO5piEW3JAhFhw/exec';
const ICON = 'https://fonts.gstatic.com/s/e/notoemoji/latest/1f3db_fe0f/512.png';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

async function epHash(ep) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ep));
  return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 24);
}

self.addEventListener('push', e => {
  e.waitUntil((async () => {
    let n = { title: 'Telarete', body: 'Something new for you in Telarete', url: '/', tag: 'msg' };
    try {
      const s = await self.registration.pushManager.getSubscription();
      if (s) { const r = await fetch(EXEC + '?p=notif&ep=' + await epHash(s.endpoint)); const j = await r.json(); if (j && j.title) n = j; }
    } catch (err) {}
    await self.registration.showNotification(n.title, { body: n.body, icon: ICON, badge: ICON, tag: n.tag || 'msg', data: { url: n.url || '/' } });
  })());
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || '/';
  e.waitUntil((async () => {
    const L = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of L) { if (c.url.indexOf(self.location.origin) === 0) { try { await c.navigate(url); } catch (err) {} return c.focus(); } }
    return self.clients.openWindow(url);
  })());
});
