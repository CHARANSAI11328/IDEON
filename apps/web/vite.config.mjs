import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { defineConfig, searchForWorkspaceRoot } from 'vite'

export default defineConfig({
  server: { fs: { allow: [searchForWorkspaceRoot(process.cwd()), '../..'] } },
  plugins: [{
    name: 'ideon-app-shell',
    generateBundle(_, bundle) {
      const assets = Object.keys(bundle).filter(file => !file.endsWith('.map')).sort()
      const publicFiles = ['manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'OFL-Patrick-Hand.txt', 'OFL-Caveat.txt']
      const hash = createHash('sha256')
      for (const file of assets) {
        const item = bundle[file]
        hash.update(file).update(item.type === 'chunk' ? item.code : item.source)
      }
      for (const file of publicFiles) hash.update(readFileSync(new URL('./public/' + file, import.meta.url)))
      const version = hash.digest('hex').slice(0, 16)
      const shell = [...new Set(['/index.html', ...[...publicFiles, ...assets].map(file => '/' + file)])]

      this.emitFile({ type: 'asset', fileName: 'sw.js', source: `
const CACHE = 'ideon-shell-${version}';
const SHELL = ${JSON.stringify(shell)};
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith('ideon-shell-') && key !== CACHE).map(key => caches.delete(key))
  )).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin ||
      url.pathname === '/api' || url.pathname.startsWith('/api/')) return;

  const isNotebookRoute = url.pathname === '/' || url.pathname === '/notes' || url.pathname === '/notebook' || url.pathname.startsWith('/notebook/') || url.pathname.startsWith('/roadmaps/');
  if (request.mode === 'navigate' && isNotebookRoute) {
    event.respondWith(fetch(request).catch(() => caches.open(CACHE).then(cache => cache.match('/index.html'))));
  } else if (SHELL.includes(url.pathname)) {
    event.respondWith(caches.open(CACHE).then(cache => cache.match(url.pathname)).then(hit => hit || fetch(request)));
  }
});
` })
    },
  }],
})
