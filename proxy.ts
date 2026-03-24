/**
 * Genie Dev Proxy & UI Server
 *
 * Serves the admin console (`console.html`), connection wizard (`connect.html`), and landing
 * page (`index.html`). Securely proxies `/api/*` requests to the local Omni backend running
 * at port 8882, injecting the API key server-side so it is never exposed to client browsers.
 * Also generates QR Code images from WhatsApp pairing payloads using the `qrcode` library.
 *
 * Usage: bun run proxy.ts
 */

import QRCode from 'qrcode'

const PORT = Number(process.env.PROXY_PORT ?? 3333)
const OMNI = process.env.OMNI_API_URL ?? 'http://localhost:8882'
const API_KEY = process.env.OMNI_API_KEY ?? ''
const DEFAULT_INSTANCE_ID = process.env.DEFAULT_INSTANCE_ID ?? ''

if (!API_KEY) {
  console.error('ERROR: OMNI_API_KEY is not set. Run: source ~/genie/.env')
  process.exit(1)
}

/** Generate a QR PNG buffer from an omni instance ID */
async function qrForInstance(instanceId: string): Promise<Uint8Array | null> {
  const res = await fetch(`${OMNI}/api/v2/instances/${instanceId}/qr`, {
    headers: { 'x-api-key': API_KEY }
  })
  const json = await res.json() as any
  const qrData = json?.data?.qr
  if (!qrData) return null
  const buf = await QRCode.toBuffer(qrData, { width: 280, margin: 2 })
  return new Uint8Array(buf)
}

Bun.serve({
  port: PORT,
  async fetch(req: Request) {
    const url = new URL(req.url)

    // Handle CORS preflight
    if (req.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, x-api-key',
        }
      })
    }

    // QR image for the default WhatsApp instance
    if (url.pathname === '/qr-image.png') {
      const buf = await qrForInstance(DEFAULT_INSTANCE_ID)
      if (!buf) return new Response('No QR', { status: 404 })
      return new Response(buf, { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'no-cache' } })
    }

    // QR image for any instance: /qr-image/:instanceId
    if (url.pathname.startsWith('/qr-image/')) {
      const instanceId = url.pathname.split('/').pop() ?? ''
      const buf = await qrForInstance(instanceId)
      if (!buf) return new Response('No QR', { status: 404 })
      return new Response(buf, { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'no-cache' } })
    }

    // API Proxy — forwards /api/* to Omni, injecting the secret key server-side
    if (url.pathname.startsWith('/api/')) {
      const target = OMNI + url.pathname + url.search
      const proxyHeaders = new Headers()
      proxyHeaders.set('x-api-key', API_KEY)
      const ct = req.headers.get('content-type')
      if (ct) proxyHeaders.set('content-type', ct)

      const res = await fetch(target, {
        method: req.method,
        headers: proxyHeaders,
        body: req.method !== 'GET' && req.method !== 'HEAD' ? req.body : undefined,
      })

      const resHeaders = new Headers(res.headers)
      resHeaders.set('Access-Control-Allow-Origin', '*')
      return new Response(res.body, { status: res.status, headers: resHeaders })
    }

    // Static file routing
    const staticRoutes: Record<string, string> = {
      '/console':      'console.html',
      '/console.html': 'console.html',
      '/':             'connect.html',
      '/connect.html': 'connect.html',
      '/index.html':   'index.html',
      '/landing':      'index.html',
    }

    const file = staticRoutes[url.pathname]
    if (file) {
      return new Response(Bun.file(import.meta.dir + '/' + file), {
        headers: { 'Content-Type': 'text/html' }
      })
    }

    return new Response('Not found', { status: 404 })
  },
})

console.log(`\nGenie Proxy running at http://localhost:${PORT}`)
console.log(`  Console : http://localhost:${PORT}/console`)
console.log(`  Connect : http://localhost:${PORT}/connect.html`)
console.log(`  Landing : http://localhost:${PORT}/index.html\n`)
