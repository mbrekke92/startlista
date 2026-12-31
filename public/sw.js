// startlista service worker.
// Siden hentes alltid fra nettet først, så brukerne får nye versjoner med en gang.
// Lagret kopi brukes bare uten nett. Data fra Supabase lagres aldri her.
const CACHE = 'startlista-v3'

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(['/', '/manifest.json', '/app-192.png'])).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).then((res) => {
        if (res.ok) { const copy = res.clone(); event.waitUntil(caches.open(CACHE).then((c) => c.put('/', copy))) }
        return res
      }).catch(() => caches.match('/'))
    )
    return
  }

  // Filene i /assets og /fonts har unikt navn per versjon og endres aldri.
  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/fonts/')) {
    event.respondWith(
      caches.match(request).then((hit) => hit || fetch(request).then((res) => {
        const page = (res.headers.get('content-type') || '').includes('text/html') // manglende fil, ikke lagre den
        if (res.ok && !page) { const copy = res.clone(); event.waitUntil(caches.open(CACHE).then((c) => c.put(request, copy))) }
        return res
      }))
    )
  }
})
