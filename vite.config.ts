import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import type { IncomingMessage, ServerResponse } from 'node:http'

const envKeys = [
  'STRIPE_SECRET_KEY',
  'STRIPE_WEBHOOK_SECRET',
  'CLERK_WEBHOOK_SIGNING_SECRET',
  'SITE_URL',
  'DATABASE_URL',
  'POSTGRES_URL',
  'CLERK_SECRET_KEY',
  'ADMIN_EMAILS',
  'VITE_ADMIN_EMAILS',
  'RESEND_API_KEY',
  'RESEND_FROM',
  'CRON_SECRET',
] as const

type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'

type Route = {
  method: Method
  path: string
  load: () => Promise<(request: Request) => Promise<Response>>
}

const routes: Route[] = [
  {
    method: 'POST',
    path: '/api/create-checkout-session',
    load: async () => (await import('./api/create-checkout-session.ts')).POST,
  },
  {
    method: 'GET',
    path: '/api/checkout-session',
    load: async () => (await import('./api/checkout-session.ts')).GET,
  },
  {
    method: 'GET',
    path: '/api/inventory',
    load: async () => (await import('./api/inventory.ts')).GET,
  },
  {
    method: 'GET',
    path: '/api/orders',
    load: async () => (await import('./api/orders.ts')).GET,
  },
  {
    method: 'POST',
    path: '/api/orders',
    load: async () => (await import('./api/orders.ts')).POST,
  },
  {
    method: 'GET',
    path: '/api/admin',
    load: async () => (await import('./api/admin.ts')).GET,
  },
  {
    method: 'POST',
    path: '/api/admin',
    load: async () => (await import('./api/admin.ts')).POST,
  },
  {
    method: 'GET',
    path: '/api/admin-summary',
    load: async () => (await import('./api/admin.ts')).GET,
  },
  {
    method: 'GET',
    path: '/api/admin-inventory',
    load: async () => (await import('./api/admin.ts')).GET,
  },
  {
    method: 'POST',
    path: '/api/admin-inventory',
    load: async () => (await import('./api/admin.ts')).POST,
  },
  {
    method: 'GET',
    path: '/api/admin-competitors',
    load: async () => (await import('./api/admin.ts')).GET,
  },
  {
    method: 'POST',
    path: '/api/admin-competitors',
    load: async () => (await import('./api/admin.ts')).POST,
  },
  {
    method: 'POST',
    path: '/api/appointment',
    load: async () => (await import('./api/appointment.ts')).POST,
  },
  {
    method: 'POST',
    path: '/api/return',
    load: async () => (await import('./api/appointment.ts')).POST,
  },
  {
    method: 'POST',
    path: '/api/wait',
    load: async () => (await import('./api/appointment.ts')).POST,
  },
  {
    method: 'POST',
    path: '/api/clerk-webhook',
    load: async () => (await import('./api/clerk-webhook.ts')).POST,
  },
  {
    method: 'GET',
    path: '/api/member',
    load: async () => (await import('./api/member.ts')).GET,
  },
  {
    method: 'POST',
    path: '/api/member',
    load: async () => (await import('./api/member.ts')).POST,
  },
  {
    method: 'PUT',
    path: '/api/member',
    load: async () => (await import('./api/member.ts')).PUT,
  },
  {
    method: 'DELETE',
    path: '/api/member',
    load: async () => (await import('./api/member.ts')).DELETE,
  },
  {
    method: 'POST',
    path: '/api/stripe-webhook',
    load: async () => (await import('./api/stripe-webhook.ts')).POST,
  },
  {
    method: 'POST',
    path: '/api/subscribe',
    load: async () => (await import('./api/subscribe.ts')).POST,
  },
  {
    method: 'GET',
    path: '/api/subscribe-confirm',
    load: async () => (await import('./api/subscribe.ts')).GET,
  },
  {
    method: 'GET',
    path: '/api/stills-week',
    load: async () => (await import('./api/subscribe.ts')).GET,
  },
  {
    method: 'GET',
    path: '/api/subscribe',
    load: async () => (await import('./api/subscribe.ts')).GET,
  },
  {
    method: 'GET',
    path: '/api/notices',
    load: async () => (await import('./api/notices.ts')).GET,
  },
  {
    method: 'PATCH',
    path: '/api/notices',
    load: async () => (await import('./api/notices.ts')).PATCH,
  },
  {
    method: 'POST',
    path: '/api/notices',
    load: async () => (await import('./api/notices.ts')).POST,
  },
]

function originOf(req: IncomingMessage) {
  return `http://${req.headers.host}`
}

async function writeJson(res: ServerResponse, response: Response) {
  res.statusCode = response.status
  response.headers.forEach((value, key) => {
    res.setHeader(key, value)
  })
  if (response.status >= 300 && response.status < 400) {
    res.end()
    return
  }
  if (!res.getHeader('content-type')) {
    res.setHeader('content-type', 'application/json')
  }
  res.end(Buffer.from(await response.arrayBuffer()))
}

function headerValue(value: string | string[] | undefined) {
  if (Array.isArray(value)) return value.join(', ')
  return value ?? ''
}

function atelierApi(env: Record<string, string>): Plugin {
  return {
    name: 'atelier-api',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const pathname = req.url?.split('?')[0] ?? ''
        const route = routes.find(
          (entry) => entry.path === pathname && entry.method === req.method,
        )
        if (!route) {
          next()
          return
        }

        void (async () => {
          for (const key of envKeys) {
            if (env[key]) process.env[key] = env[key]
          }
          try {
            const chunks: Buffer[] = []
            const hasBody = route.method === 'POST' || route.method === 'PATCH' || route.method === 'PUT'
            if (hasBody) {
              for await (const chunk of req) {
                chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk)
              }
            }
            const headers: Record<string, string> = {}
            for (const [key, value] of Object.entries(req.headers)) {
              if (key === 'host' || key === 'content-length' || key === 'connection') continue
              const next = headerValue(value)
              if (next) headers[key] = next
            }
            if (!headers['content-type']) headers['content-type'] = 'application/json'
            if (!headers.origin) headers.origin = originOf(req)

            const request = new Request(`${originOf(req)}${req.url}`, {
              method: route.method,
              headers,
              body: hasBody ? Buffer.concat(chunks) : undefined,
            })
            const handler = await route.load()
            await writeJson(res, await handler(request))
          } catch (caught) {
            console.error(caught)
            res.statusCode = 500
            res.setHeader('content-type', 'application/json')
            res.end(JSON.stringify({ error: 'The atelier could not complete that request.' }))
          }
        })()
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const clerkPublishable =
    env.VITE_CLERK_PUBLISHABLE_KEY || env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || ''

  return {
    plugins: [
      react(),
      tailwindcss(),
      atelierApi(env),
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: false,
        includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png'],
        manifest: false,
        workbox: {
          // Take over as soon as a new version is installed, so returning visitors get each deploy.
          skipWaiting: true,
          clientsClaim: true,
          cleanupOutdatedCaches: true,
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//],
          globPatterns: ['**/*.{js,css,html,svg,png,jpg,jpeg,webp,woff2}'],
          // Responsive variants are fetched on demand and kept by the 'kiano-cloth' runtime cache below;
          // precaching all ~170 of them would make every install download the full set.
          globIgnores: ['**/images/competitors/**', '**/images/opt/**'],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'kiano-type-css',
                expiration: { maxEntries: 8, maxAgeSeconds: 60 * 60 * 24 * 365 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'kiano-type',
                expiration: { maxEntries: 24, maxAgeSeconds: 60 * 60 * 24 * 365 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /\/api\/inventory/,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'kiano-cuts',
                expiration: { maxEntries: 16, maxAgeSeconds: 60 * 60 * 24 * 7 },
                cacheableResponse: { statuses: [200] },
              },
            },
            {
              urlPattern: /\/api\//,
              handler: 'NetworkOnly',
            },
            {
              urlPattern: /\.(?:png|gif|jpg|jpeg|webp|svg)(?:\?.*)?$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'kiano-cloth',
                expiration: { maxEntries: 80, maxAgeSeconds: 60 * 60 * 24 * 30 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
          ],
        },
      }),
    ],
    envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
    define: {
      'import.meta.env.VITE_CLERK_PUBLISHABLE_KEY': JSON.stringify(clerkPublishable),
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, 'src'),
      },
    },
  }
})
