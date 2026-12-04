/**
 * Client error reporting with no third-party SDK.
 *
 * Errors are sent with sendBeacon to /api/client-error (rewritten onto the
 * notices function: Hobby allows 12 functions and all 12 are used), which writes
 * one JSON line per error to the Vercel runtime logs. Search the logs for
 * "client_error".
 *
 * No personal data: message, stack, route path (no query string), release and
 * browser only. At most MAX_PER_PAGE reports per page load, each message once.
 */
const ENDPOINT = '/api/client-error'
const MAX_PER_PAGE = 5
const sent = new Set<string>()

/** Noise that is not ours or not actionable. */
const IGNORE = [
  /ResizeObserver loop/i,
  /^Script error\.?$/i,
  /chrome-extension:|moz-extension:|safari-(web-)?extension:/i,
  /Load failed|Failed to fetch|NetworkError/i,
]

export type ErrorKind = 'render' | 'error' | 'unhandledrejection'

function describe(error: unknown) {
  if (error instanceof Error) return { message: error.message, stack: error.stack ?? '' }
  if (typeof error === 'string') return { message: error, stack: '' }
  try {
    return { message: JSON.stringify(error), stack: '' }
  } catch {
    return { message: String(error), stack: '' }
  }
}

export function reportError(kind: ErrorKind, error: unknown, extra?: { componentStack?: string }) {
  try {
    if (import.meta.env.DEV) return
    const { message, stack } = describe(error)
    if (!message || IGNORE.some((re) => re.test(message) || re.test(stack))) return
    const key = `${kind}:${message}`
    if (sent.has(key) || sent.size >= MAX_PER_PAGE) return
    sent.add(key)
    const body = JSON.stringify({
      kind,
      message: message.slice(0, 500),
      stack: stack.slice(0, 2000),
      componentStack: extra?.componentStack?.slice(0, 1500),
      path: location.pathname,
      release: import.meta.env.VITE_RELEASE ?? '',
      ua: navigator.userAgent.slice(0, 200),
    })
    const blob = new Blob([body], { type: 'application/json' })
    if (!navigator.sendBeacon?.(ENDPOINT, blob)) {
      void fetch(ENDPOINT, { method: 'POST', body, headers: { 'content-type': 'application/json' }, keepalive: true }).catch(() => {})
    }
  } catch {
    // Reporting must never throw into the page.
  }
}

export function installGlobalErrorReporting() {
  window.addEventListener('error', (event) => reportError('error', event.error ?? event.message))
  window.addEventListener('unhandledrejection', (event) => reportError('unhandledrejection', event.reason))
}
