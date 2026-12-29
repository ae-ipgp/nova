/*
 * NoVA service worker. Caches ONLY the site's own static files so the app shell opens quickly and
 * works offline-ish. It never caches gateway/Supabase responses: records, files and sign-in state
 * must always come live from the server (Blueprint §11).
 * Bump VERSION on every release so old caches are removed.
 */
const VERSION = 'nova-v2'
const SHELL = ['/', '/favicon.png', '/brand/icon-192.png']

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()))
})

// Device notifications (sent by the NoVA gateway through Firebase Cloud Messaging as data messages).
self.addEventListener('push', (e) => {
  let data = {}
  try {
    const payload = e.data ? e.data.json() : {}
    data = payload.data || payload.notification || payload
  } catch {
    data = { title: 'NoVA', body: e.data ? e.data.text() : '' }
  }
  const title = data.title || 'NoVA'
  e.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || '',
      icon: '/brand/icon-192.png',
      badge: '/favicon.png',
      data: { url: data.url || '/' },
    }),
  )
})

self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const target = new URL((e.notification.data && e.notification.data.url) || '/', self.location.origin).href
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
      const open = wins.find((w) => w.url.startsWith(self.location.origin))
      if (open) return open.focus().then((w) => (w && 'navigate' in w ? w.navigate(target) : undefined))
      return self.clients.openWindow(target)
    }),
  )
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== self.location.origin) return // never touch cross-origin (gateway, Supabase, Google)

  // Hashed build assets and brand files: cache-first.
  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/brand/') || url.pathname.startsWith('/mascot/')) {
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok && !(res.headers.get('content-type') || '').includes('text/html')) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)) }
        return res
      })),
    )
    return
  }

  // Page navigations: network first, fall back to the cached shell when offline.
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(() => caches.match('/')))
  }
})
