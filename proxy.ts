/**
 * Dev proxy — serves console.html, connect.html and proxies /api/* to omni at :8882
 * Usage: bun run ~/genie/proxy.ts
 */

import QRCode from 'qrcode'

const PORT = 3333
const OMNI = 'http://localhost:8882'
const API_KEY = 'omni_sk_A0WEAO6RUZUVsmB8VnGWTvfoXkhjt05u'
const INSTANCE_ID = '81f9747e-fd74-4610-af32-a1ec82374917'

Bun.serve({
  port: PORT,
  async fetch(req) {
    const url = new URL(req.url)

    // Generate QR as PNG server-side for whatsapp default instance
    if (url.pathname === '/qr-image.png') {
      const res = await fetch(`${OMNI}/api/v2/instances/${INSTANCE_ID}/qr`, {
        headers: { 'x-api-key': API_KEY }
      })
      const json = await res.json() as any
      const qrData = json?.data?.qr
      if (!qrData) return new Response('No QR', { status: 404 })
      const buffer = await QRCode.toBuffer(qrData, { width: 280, margin: 2 })
      return new Response(buffer, { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'no-cache' } })
    }

    // QR for any instance via /qr-image/:instanceId
    if (url.pathname.startsWith('/qr-image/')) {
      const iid = url.pathname.split('/').pop()
      const res = await fetch(`${OMNI}/api/v2/instances/${iid}/qr`, {
        headers: { 'x-api-key': API_KEY }
      })
      const json = await res.json() as any
      const qrData = json?.data?.qr
      if (!qrData) return new Response('No QR', { status: 404 })
      const buffer = await QRCode.toBuffer(qrData, { width: 280, margin: 2 })
      return new Response(buffer, { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'no-cache' } })
    }

    // Proxy /api/* → omni, injecting the API key server-side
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

    // Serve console.html at /console
    if (url.pathname === '/console' || url.pathname === '/console.html') {
      return new Response(Bun.file(import.meta.dir + '/console.html'), {
        headers: { 'Content-Type': 'text/html' }
      })
    }

    // Serve connect.html at /
    if (url.pathname === '/' || url.pathname === '/connect.html') {
      return new Response(Bun.file(import.meta.dir + '/connect.html'))
    }

    return new Response('Not found', { status: 404 })
  },
})

console.log(`Proxy running at http://localhost:${PORT}`)
console.log(`Console: http://localhost:${PORT}/console`)
console.log(`Connect: http://localhost:${PORT}/connect.html`)
