// Telarete notifications (v18.54; v18.60: tell an open Telarete at once, and reuse it when a notification is tapped). A push arrives with no text; this asks the Telarete script what to show, then shows it.
const EXEC = 'https://script.google.com/macros/s/AKfycbzq1JcRde_VtUjWuj3l9iB9ySR1NCXTrwjDUD20bIGUsvs0T2JKcvkxMO5piEW3JAhFhw/exec';
const ICON = 'https://fonts.gstatic.com/s/e/notoemoji/latest/1f3db_fe0f/512.png';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

// v18.107 (faster loading): keep a copy of the app (app.html, ~1 MB) on the phone. Opening shows the kept copy at once and fetches the newest one in the
// background for next time. ?fresh=1 (the app's Update button) always gets the newest one first.
const APPC = 'telarete-app';
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  let u; try { u = new URL(req.url); } catch (err) { return; }
  if (u.origin !== self.location.origin || !/\/app\.html$/.test(u.pathname)) return;
  const key = new URL('app.html', self.registration.scope).href;
  const net = fetch(key, { cache: 'no-cache', credentials: 'omit' }).then(r => { if (r && r.ok) { const c = r.clone(); return caches.open(APPC).then(ca => ca.put(key, c)).then(() => r, () => r); } return r; });
  e.waitUntil(net.catch(() => {}));
  if (u.searchParams.get('fresh')) { e.respondWith(net.then(r => r && r.ok ? r : caches.match(key).then(h => h || r)).catch(() => caches.match(key))); return; }
  e.respondWith(caches.match(key).then(hit => hit || net));
});
const top_ = c => !c.frameType || c.frameType === 'top-level' || c.frameType === 'auxiliary';   // v18.107: the app frame is on this site now; only talk to the page itself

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
    // v18.60 (row 178): an open chat reloads now instead of waiting for its next check.
    try { const L = await self.clients.matchAll({ type: 'window', includeUncontrolled: true }); L.filter(top_).forEach(c => c.postMessage({ type: 'push', tag: n.tag || 'msg' })); } catch (err) {}
  })());
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || '/';
  e.waitUntil((async () => {
    const L = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of L.filter(top_)) { if (c.url.indexOf(self.location.origin) === 0 && !/\/app\.html/.test(c.url)) {
      // v18.60: ask the open page to show it (no reload). Only if it doesn't answer quickly (older page, app still loading) do we reload with the link.
      const ok = await new Promise(res => { try { const ch = new MessageChannel(); const tm = setTimeout(() => res(false), 1500); ch.port1.onmessage = ev => { clearTimeout(tm); res(ev.data === 'ok'); }; c.postMessage({ type: 'open', url }, [ch.port2]); } catch (err) { res(false); } });
      try { await c.focus(); } catch (err) {}
      if (!ok) { let nav = null; try { nav = await c.navigate(url); } catch (err) {} if (!nav) return self.clients.openWindow(url); }   // v18.160 (Decide 164): a frozen page that can't be sent to → open the link fresh
      return; } }
    return self.clients.openWindow(url);
  })());
});
