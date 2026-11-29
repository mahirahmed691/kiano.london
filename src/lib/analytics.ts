/**
 * Funnel events for Vercel Web Analytics (cookieless; no consent banner change).
 *
 * `window.va` is queued by the stub in index.html and drained by
 * /_vercel/insights/script.js. Custom events need a Vercel Pro (or higher) plan;
 * on Hobby they are dropped server-side, so this stays harmless either way.
 *
 * Never put personal data here: no names, emails, addresses or Stripe ids.
 * Values must be flat: string, number, boolean or null.
 */
export type FunnelEvent = 'Add to bag' | 'Begin checkout' | 'Purchase'

type EventData = Record<string, string | number | boolean | null>

declare global {
  interface Window {
    va?: (kind: 'event', payload: { name: string; data?: EventData }) => void
  }
}

export function track(name: FunnelEvent, data?: EventData) {
  try {
    window.va?.('event', { name, data })
  } catch {
    // Analytics must never break the till.
  }
}

/** Purchase fires once per order, even if the confirmation page is reloaded. */
export function trackPurchaseOnce(orderKey: string, data: EventData) {
  const key = `kiano-purchase-tracked:${orderKey}`
  try {
    if (window.sessionStorage.getItem(key)) return
    window.sessionStorage.setItem(key, '1')
  } catch {
    // Private mode etc.: fall through and track once for this page view.
  }
  track('Purchase', data)
}
