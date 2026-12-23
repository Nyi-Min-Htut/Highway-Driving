// Build inserts the content hash. Cache a complete release before retiring the
// previous one. Online room traffic always goes straight to the server.
const scope = self.registration.scope
const prefix = 'bayline:' + scope
const name = prefix + 'c0c72d186c893949'
const shell = ['./', 'app.webmanifest', 'bayline-192.png', 'bayline-512.png']
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(name)
      await cache.addAll(shell.map((file) => new Request(new URL(file, scope), { cache: 'no-cache' })))
      await self.skipWaiting()
    })()
  )
})
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const id of await caches.keys())
        if (id.startsWith(prefix) && id !== name) await caches.delete(id)
      await self.clients.claim()
    })()
  )
})
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return
  const url = new URL(event.request.url)
  if (!url.href.startsWith(scope)) return
  const file = url.pathname.slice(new URL(scope).pathname.length)
  const path = file === '' || file === 'index.html' ? './' : file
  if (!shell.includes(path)) return
  event.respondWith(
    caches
      .open(name)
      .then(async (cache) => (await cache.match(new URL(path, scope))) || fetch(event.request))
  )
})
