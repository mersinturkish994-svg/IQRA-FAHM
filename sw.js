const prefix = 'iqf-' + self.registration.scope + '-'
const cacheName = prefix + 'v1'
const files = [
  './', './index.html', './manifest.webmanifest', './assets/192.png', './assets/512.png',
  './src/ui/style.css', './src/ui/app.js', './src/learning/engine.js',
  './src/storage/progress.js', './content/demo.js'
]

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache =>
    cache.addAll(files.map(path => new Request(path, {cache:'reload'})))))
})

// Default waiting phase keeps the previous shell intact until its tabs close.
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(prefix) && name !== cacheName) await caches.delete(name)
    }
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return
  event.respondWith((async () => {
    const cache = await caches.open(cacheName)
    return await cache.match(request, {ignoreSearch:true}) || fetch(request)
  })())
})
