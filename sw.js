const files = {"app.mjs": "1j+hyfvHa4lcapYZTJbuj9E9qC05W02f4wJigHE62dI=", "arena.mjs": "GvnbDdJG/S1oomMcL3KpPJn1y+EEbzG9Eh3uiXVRShI=", "assets/ginger.webp": "soWitNWVSIGWSXXhp0oVxPxj6xU+b5QHdjndwH7GoBc=", "assets/gray.webp": "sPadB2qPJIF5fT8GUE0/qOkDmjV4LU29qulDAa8fpZU=", "assets/logo.svg": "dYhoQa1dAh91W7ZP8T1nXlEsbwj6psZe1HWd1E0sGD4=", "assets/pair.webp": "aVf0xXHuldpzZJmJqVjUsdJ17as5IYfpNU2jhAgFN4k=", "assets/voice/bank.json": "6k89XtqulrREeq5Io0wPmZYDoGuedDL0hf+wfGh8dN4=", "assets/voice/chew-461202.wav": "IPy0Ebsb/7lmL7ahtWeQtrRifFC48waaL3s8VSUFgTA=", "assets/voice/chew-753525.wav": "mjCeVUtzpP1fSbDg54to2JG4QTG50pyJfhucvzNyEgc=", "assets/voice/fight-316916.wav": "t+OMV+1RFQdKexvKSavs+XG4lA6rynaxs/HhitQoyMI=", "assets/voice/fight-656619.wav": "5Kw0N7rD3eoFjWbKpRLiRSYgr1dOG8YneP2b10ZaZ18=", "assets/voice/growl-146967.wav": "L/RrwuKoIwMCXvjR340O4bUBk6Kj4F7ipKNWGSNCjp8=", "assets/voice/growl-532226.wav": "x1fFjF2StP2htU8telIyR4ciN4+QaoiKCkdt6qQ6YHM=", "assets/voice/growl-656619.wav": "pLyOm9ERGdOaX2DgbiRRzL68v1hyy3S2M0Yqb+qw0iQ=", "assets/voice/growl-675401.wav": "kSgyfJDt09LL1ar/4qw84Duiu4OCA8Ei1G4s1inVJbQ=", "assets/voice/growl-679954.wav": "BTztwzMYEHCIyUrk3wunIJ3eyvKDK0Fz+kdcz57FzsM=", "assets/voice/hiss-146960.wav": "IMZl8LixgeFDyL62r26hFpJzKeBQmgul9GIoRia/+Zc=", "assets/voice/hiss-146963.wav": "0BYna3Gq7Np9SpRMOkyPDhTvH302W7n5aoSvBBtow5c=", "assets/voice/hiss-750495.wav": "4t+YEmG0/I0eygmianunMkWuvurBSkiE+oY7lWAm5ns=", "assets/voice/hiss-819958.wav": "JK0pZAdCOJhM+hNejIKZHReDlD0ugXhWNiVDjzhwPhA=", "assets/voice/howl-471059.wav": "fVQVF3IP49dCvf6L7zxzwLcC2fZqckELpIM+mWkyt+4=", "assets/voice/howl-675401.wav": "aWYbCMy+h8nu85U8V2Pd9PPankAwcHmdxVa8ByRIJJc=", "assets/voice/mew-333916.wav": "SxbM70aJ5e6sYHvymt3HVnoLpwR/IencWZ39dClutic=", "assets/voice/mew-381783.wav": "em2SuKowVfPFB9QP05uOubwRVUyMVpVF9Mo1RBF4wgo=", "assets/voice/mew-414042.wav": "E6y1/zoUKPqAviihiXIGd0+mhwD9XQFqJGOrh5F3QxE=", "assets/voice/mew-813113.wav": "fiSp/XW0ymBgSA15xqad6YvzetBFp+Vz1mbnAIP1vGI=", "assets/voice/warble-471059.wav": "ba398xYXynKDIr1hc1ULxN8Kk4dVICOg64H9GdW6NZc=", "assets/voice/warble-532226.wav": "fd67Pb28uvclM30EDt6ITix61bY/qNEueQkjgcdmeXg=", "clearance.mjs": "xAFY65eOONeqBz8tRgIOsDYGtGs7nwj+LnQcuVSL4qM=", "gesture.mjs": "QEIq3VtA/dqLY/41mmI4tMVB46+IBk05aAYH7lj4Ors=", "head.mjs": "pD83G6cY8jfYfE6PzwnckYn/w9aQNmIvRq8aDfNRuZw=", "index.html": "DNYPKKbULQSb7zPbglfHRZkeMqlTUih7aE/C6PUGvvU=", "jaw.mjs": "FEuIfhkd5x6KZxmh9YW3cmM6aI2cb+emE45hjSBZ3Yo=", "limbs.mjs": "6/K8Ar6eKR9VE01UqgyR4KCD+4B5YbIjj+W9XtXK20Q=", "motion.mjs": "Sq6axUgbjrbHFFTug9UFnO0YgGWVnWeblRQ54XmudwE=", "outline.mjs": "0aGzDZs02G6vpTfFZnvhB3Dhy4kLQ2YalpeWkKhZXUs=", "photos.mjs": "cIFVYyZ8IUEgrCyIkY/xC0lHoaxqGsYYevFVRxdpcc4=", "pose-local.mjs": "/GP3Y2KEjjr+oUtsXfJu8esZyMCnCdElY/rBc8KV8FI=", "pose.mjs": "TbNvHFf/WkMnmi0l9zpnLZCZyA7SXc/tQj3w7fRofvU=", "power.mjs": "si3jhAxMTBJ+ydXSWwtelQnqNKPVLQ1MuORp2OvUXvI=", "rules.mjs": "vg3QsMfqgTBeOkxszQ/DWhvePhJxlnyCdCy6NwL3bzU=", "scene.mjs": "QXw+AUQqZ/LD54Lshjbn+J4GzX7CmDZtwU6hGLT28uc=", "sound.mjs": "F+NoJVe4HFUMh6specv9zpxrYlBvWNqD2g3TpFlogGw=", "style.css": "yQAlIMDUB1+cq4Vd/8UIjA5xtPIqaEr9RmELxL9MRXw=", "tail.mjs": "auuuIeVGwVCq/GCmNmQebw6XPKocd+Q6Hl5lbCxMjTo=", "vendor/animal.0.bin": "aZNvoaDkcIXdtsn1lL2vcM9kOgS1LhDoLI0hp3sHPpc=", "vendor/animal.1.bin": "xYSztaq+BDT+31w5lnmPAfnzo+VetgU054oDTbaHVsY=", "vendor/animal.2.bin": "VdPmtlvyq2Ej2R0A59qnGJdkkRaEb4WzeAWdBcIkyOM=", "vendor/ort-wasm-simd-threaded.mjs": "dF63wM5vGKaqUhlxsod7q8f/sn7stYqzvG5e9Gkmcug=", "vendor/ort-wasm-simd-threaded.wasm": "IH0CvkWRwVawqY8CTz1YAFtbBMkidNdZ+zkDOMY1Weo=", "vendor/ort.wasm.min.mjs": "9T7UeS51jnIy93nUeeuJMbl/86suO5oz7gDRJR/9qtY=", "vendor/three.js": "PmkKx9GAsKrfCJG+o57sZD4p4tPnXJmxholRhmX2m6Y="}
const lazy = ["vendor/ort-wasm-simd-threaded.mjs", "vendor/ort-wasm-simd-threaded.wasm", "vendor/ort.wasm.min.mjs", "vendor/animal.0.bin", "vendor/animal.1.bin", "vendor/animal.2.bin", "pose-local.mjs"]
// The release builder prepends a map of path -> SHA-256 and the optional paths.
const scope = self.registration.scope
const store = 'hajimi-assets:' + scope
const paths = new Map(Object.keys(files).map(path => [new URL(path, scope).href, path]))
const key = path => new URL('.hf-cache/' + encodeURIComponent(files[path]) + '/' + path, scope).href

async function asset(cache, path, optional = false) {
  const hit = await cache.match(key(path))
  if (hit) return hit
  const response = await fetch(new URL(path, scope), {
    cache: 'no-store', redirect: 'error', integrity: 'sha256-' + files[path]
  })
  if (response.status !== 200) throw new Error(path)
  try {
    await cache.put(key(path), response.clone())
  } catch (error) {
    // A full disk should never prevent a one-time local recognition.
    if (!optional) throw error
  }
  return response
}

self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(store)
  const core = Object.keys(files).filter(path => !lazy.includes(path))
  // A failed fetch rejects installation. The active worker still uses its own hashes.
  for (let i = 0; i < core.length; i += 6)
    await Promise.all(core.slice(i, i + 6).map(path => asset(cache, path)))
})()))

self.addEventListener('activate', event => event.waitUntil((async () => {
  const cache = await caches.open(store)
  const keep = new Set(Object.keys(files).map(key))
  for (const request of await cache.keys())
    if (!keep.has(request.url)) await cache.delete(request)
  await self.clients.claim()
})()))

self.addEventListener('fetch', event => {
  const req = event.request
  if (req.method !== 'GET' || req.headers.has('range')) return
  const url = new URL(req.url)
  // Only the navigation can have invitation parameters. Never store the link.
  if (req.mode === 'navigate') url.search = ''
  const path = url.href === scope ? 'index.html' : paths.get(url.href)
  if (!path) return
  event.respondWith(caches.open(store).then(cache => asset(cache, path, true)))
})

self.addEventListener('message', event => {
  if (event.data === 'apply') event.waitUntil((async () => {
    const tabs = await self.clients.matchAll({includeUncontrolled:true, type:'window'})
    const other = tabs.some(tab => tab.id !== event.source.id && tab.url.startsWith(scope))
    if (other) return event.ports[0].postMessage('busy')
    await self.skipWaiting()
    event.ports[0].postMessage('ok')
  })())
  if (event.data === 'model') event.waitUntil((async () => {
    const cache = await caches.open(store)
    const keys = new Set((await cache.keys()).map(req => req.url))
    event.ports[0].postMessage(lazy.every(path => keys.has(key(path))))
  })())
})
