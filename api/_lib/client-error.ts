const CLIENT_ERROR_MAX_BYTES = 8_000
const clip = (value: unknown, max: number) => (typeof value === 'string' ? value.slice(0, max) : undefined)

/**
 * Browser error reports (src/lib/report-error.ts), reached as /api/client-error via
 * a rewrite: the Hobby plan's 12 functions are all used. Writes one JSON line to
 * the runtime logs (search "client_error"); nothing is stored.
 */
export async function clientError(request: Request) {
  const url = new URL(request.url)
  const origin = request.headers.get('origin')
  if (origin) {
    let host = ''
    try {
      host = new URL(origin).host
    } catch {
      // "null" from sandboxed frames and file:// pages
    }
    if (host !== url.host) return new Response(null, { status: 403 })
  }
  const text = await request.text().catch(() => '')
  if (!text || text.length > CLIENT_ERROR_MAX_BYTES) return new Response(null, { status: 413 })
  let body: Record<string, unknown>
  try {
    body = JSON.parse(text) as Record<string, unknown>
  } catch {
    return new Response(null, { status: 400 })
  }
  // Content-Security-Policy-Report-Only violations (report-uri, application/csp-report).
  const csp = body['csp-report'] as Record<string, unknown> | undefined
  if (csp && typeof csp === 'object') {
    let page = ''
    try {
      page = new URL(String(csp['document-uri'] ?? '')).pathname
    } catch {
      // keep empty
    }
    console.warn(
      JSON.stringify({
        tag: 'csp_violation',
        directive: clip(csp['effective-directive'] ?? csp['violated-directive'], 60),
        blocked: clip(csp['blocked-uri'], 200),
        page: page.slice(0, 200),
        source: clip(csp['source-file'], 200),
        line: typeof csp['line-number'] === 'number' ? csp['line-number'] : undefined,
        sample: clip(csp['script-sample'], 80),
        disposition: clip(csp.disposition, 20),
      }),
    )
    return new Response(null, { status: 204 })
  }

  console.error(
    JSON.stringify({
      tag: 'client_error',
      kind: clip(body.kind, 30),
      message: clip(body.message, 500),
      path: clip(body.path, 200),
      release: clip(body.release, 40),
      ua: clip(body.ua, 200),
      stack: clip(body.stack, 2000),
      componentStack: clip(body.componentStack, 1500),
    }),
  )
  return new Response(null, { status: 204 })
}

export function isClientError(request: Request) {
  const url = new URL(request.url)
  return url.searchParams.get('section') === 'client-error' || url.pathname.endsWith('/client-error')
}
