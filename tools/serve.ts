import { bundle, entries, root } from './bundle.ts'

// Loopback only. Compile on reload so test pages and the game always
// exercise the working tree without regenerating the Pages files.
const preview = Bun.argv.includes('--preview')
const args = Bun.argv.slice(2).filter(arg => !arg.startsWith('--'))
const headers = { 'Cache-Control': 'no-store' }
const server = Bun.serve({
  hostname: '127.0.0.1',
  port: Number(args[0] ?? (preview ? 5091 : 5088)),
  async fetch(request) {
    const path = new URL(request.url).pathname
    const route = preview ? path : '/docs' + path
    const page = route.endsWith('/') ? route + 'index.html' : route
    const qa = preview && /^\/qa\/browser\/[a-z-]+\.js$/.test(page)
    const target = page.match(/^\/docs\/build\/(game|guide)\.js$/)?.[1] as keyof typeof entries | undefined
    if (target || qa) {
      const entry = target ? entries[target] : page.slice(1, -3) + '.ts'
      if (await Bun.file(root + '/' + entry).exists())
        return new Response(await bundle(entry, false), { headers: { ...headers, 'Content-Type': 'text/javascript; charset=utf-8' } })
    }
    if (page === '/docs/guide') return Response.redirect(new URL('guide/', request.url))
    if (page.startsWith('/docs/') || (preview && /^\/qa\/[a-z-]+\.html$/.test(page))) {
      const file = Bun.file(root + page)
      if (await file.exists()) return new Response(file, { headers })
    }
    return new Response('Not found', { status: 404 })
  },
})
console.log(server.url.href + (preview ? 'docs/' : ''))
