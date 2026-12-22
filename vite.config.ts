import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { defineConfig, loadEnv } from 'vite'

/** Emits sw.js: precaches every built and public file so the game runs offline once it has loaded online. */
const offline = {
  name: 'offline',
  apply: 'build' as const,
  generateBundle(_: unknown, bundle: Record<string, unknown>) {
    const pub = (dir: string): string[] =>
      readdirSync(`public/${dir}`, { withFileTypes: true }).flatMap((e) =>
        e.name.startsWith('.') ? [] : e.isDirectory() ? pub(`${dir}${e.name}/`) : [`${dir}${e.name}`],
      )
    const files = ['./', ...Object.keys(bundle), ...pub('').filter((f) => !f.startsWith('assets/startup/'))].sort() // launch images are only read by iOS at install
    const hash = createHash('sha256').update(JSON.stringify(files))
    hash.update(readFileSync('index.html')) // its name never changes
    for (const file of files) if (file !== './' && !(file in bundle)) hash.update(readFileSync('public/' + file))
    const version = hash.digest('hex').slice(0, 10)
    this.emitFile({
      type: 'asset',
      fileName: 'sw.js',
      source: `const CACHE = 'peak-alpine-rush-${version}'
const FILES = ${JSON.stringify(files)}
self.addEventListener('install', (e) => {
  // no-cache: check with the server, or a file the browser still holds from the last version ends up in this one
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'no-cache' })))).then(() => self.skipWaiting()))
})
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('peak-alpine-rush-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return
  // Preloaded modules and styles can send a different Origin header from addAll.
  // Match only this build's immutable, same-origin game files.
  e.respondWith(caches.open(CACHE).then(async (cache) => {
    const hit = await cache.match(e.request, { ignoreSearch: true, ignoreVary: true })
    if (hit) return hit
    return fetch(e.request).catch(() => e.request.mode === 'navigate' ? cache.match('./') : Response.error())
  }))
})
`,
    } as never)
  },
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'VITE_')
  const site = (env.VITE_SITE_URL || 'https://trovster.github.io/peak-alpine-rush/').replace(/\/?$/, '/')
  return {
    // Works at a domain root or a GitHub Pages repository subpath.
    base: './',
    plugins: [offline, { name: 'site-metadata', transformIndexHtml: (html) => html.replaceAll('__SITE_URL__', site) }],
    build: {
      rolldownOptions: {
        output: {
          entryFileNames: 'assets/ui/[name]-[hash].js',
          chunkFileNames: (chunk) => {
            const folder =
              /^(engine|render|ui|sound)(?:-|$)/.exec(chunk.name)?.[1] ??
              (chunk.moduleIds.some((id) => id.includes('/three/')) ? 'engine' : 'ui')
            return `assets/${folder}/[name]-[hash].js`
          },
          assetFileNames: (asset) => {
            const name = asset.names[0] ?? ''
            const folder = /\.css$/.test(name)
              ? 'css'
              : /\.(png|jpe?g|webp|svg|ico)$/.test(name)
                ? 'img'
                : /\.(mp3|wav|ogg)$/.test(name)
                  ? 'sound'
                  : 'ui'
            return `assets/${folder}/[name]-[hash][extname]`
          },
          codeSplitting: {
            groups: [
              { name: 'render', test: /three[\\/]build[\\/]three\.core\.js/, priority: 30 },
              { name: 'engine', test: /node_modules[\\/]three[\\/]/, priority: 20 },
              { name: 'sound', test: /src[\\/]game[\\/]Sound\.ts/, priority: 10 },
              { name: 'ui', test: /src[\\/]ui[\\/]/, priority: 10 },
            ],
          },
        },
      },
    },
  }
})
