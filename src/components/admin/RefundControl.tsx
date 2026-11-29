import { useAuth } from '@clerk/react'
import { useState } from 'react'
import { formatGbpExact } from '@/lib/money'

/**
 * Refund through Stripe. The order updates when Stripe confirms (webhook), usually within
 * a minute: a full refund puts the stock back and tells the customer.
 */
export function RefundControl({
  orderId,
  customer,
  amountPence,
  refundedPence,
  onDone,
}: {
  orderId: string
  customer: string
  amountPence: number
  refundedPence: number
  onDone: () => void
}) {
  const { getToken } = useAuth()
  const remaining = Math.max(0, amountPence - refundedPence)
  const [pounds, setPounds] = useState((remaining / 100).toFixed(2))
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState(false)

  if (remaining <= 0) return null

  async function refund(pence: number) {
    if (!Number.isInteger(pence) || pence < 1 || pence > remaining) {
      setFailed(true)
      setMessage(`Enter an amount from £0.01 to ${formatGbpExact(remaining)}.`)
      return
    }
    const full = pence === remaining && refundedPence === 0
    const ok = window.confirm(
      `Refund ${formatGbpExact(pence)} to ${customer}?\n\n` +
        `This sends the money back to their card through Stripe and can’t be undone.` +
        (full
          ? '\nThe piece goes back into stock and the customer is emailed.'
          : '\nThis is a part refund: stock is not changed.'),
    )
    if (!ok) return
    setBusy(true)
    setMessage('')
    setFailed(false)
    try {
      const token = await getToken()
      const response = await fetch('/api/admin?section=refund', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ orderId, amountPence: pence }),
      })
      const data = (await response.json().catch(() => ({}))) as { error?: string; status?: string }
      if (!response.ok) {
        setFailed(true)
        setMessage(data.error || 'The refund could not be made.')
        return
      }
      setMessage(
        `Refund of ${formatGbpExact(pence)} sent to Stripe (${data.status ?? 'pending'}). ` +
          'The order updates when Stripe confirms, usually within a minute.',
      )
      window.setTimeout(onDone, 15000)
    } catch {
      setFailed(true)
      setMessage('The refund could not be made. Check Stripe before trying again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <details className="no-print mt-3 text-[13px]">
      <summary className="cursor-pointer text-ink-soft underline-offset-4 hover:underline">
        Refund{refundedPence > 0 ? ` · ${formatGbpExact(refundedPence)} refunded so far` : ''}
      </summary>
      <div className="mt-3 flex flex-wrap items-end gap-x-5 gap-y-3 border-l border-rule pl-4">
        <button
          type="button"
          disabled={busy}
          onClick={() => void refund(remaining)}
          className="bg-ink px-3.5 py-2 text-[11px] uppercase tracking-[0.2em] text-ivory hover:opacity-85 disabled:opacity-30"
        >
          {refundedPence > 0 ? 'Refund the rest' : 'Full refund'} · {formatGbpExact(remaining)}
        </button>
        <span className="flex items-end gap-2">
          <label>
            <span className="block text-[10px] uppercase tracking-[0.22em] text-stone">Or amount (£)</span>
            <input
              inputMode="decimal"
              value={pounds}
              onChange={(event) => setPounds(event.target.value)}
              className="w-24 border-0 border-b border-rule bg-transparent py-1.5 text-[14px] outline-none focus:border-ink"
            />
          </label>
          <button
            type="button"
            disabled={busy}
            onClick={() => void refund(Math.round(Number(pounds) * 100))}
            className="text-[11px] uppercase tracking-[0.2em] text-ink-soft hover:text-ink disabled:opacity-30"
          >
            Refund amount
          </button>
        </span>
        {message ? (
          <p className={failed ? 'basis-full text-[#9b2c2c]' : 'basis-full text-ink'} role="status">
            {message}
          </p>
        ) : null}
      </div>
    </details>
  )
}
