import { useAuth } from '@clerk/react'
import { useCallback, useEffect, useState } from 'react'
import { cn } from '@/lib/cn'

type OrderEvent = {
  id: string
  kind: string
  detail: string
  adminEmail: string
  createdAt: string
}

const kindLabel: Record<string, string> = {
  paid: 'Paid',
  stage: 'Stage',
  dispatch: 'Sent with',
  week: 'Ready week',
  note: 'Note',
  refund: 'Refund',
}

function when(iso: string) {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/London',
  }).format(new Date(iso))
}

/** Timeline of an order plus private notes. Loads when first opened. */
export function OrderHistory({ orderId }: { orderId: string }) {
  const { getToken } = useAuth()
  const [open, setOpen] = useState(false)
  const [events, setEvents] = useState<OrderEvent[] | null>(null)
  const [error, setError] = useState('')
  const [text, setText] = useState('')
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    try {
      const token = await getToken()
      const response = await fetch(`/api/admin?section=history&order=${encodeURIComponent(orderId)}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      })
      const data = (await response.json()) as { events?: OrderEvent[]; error?: string }
      if (!response.ok) setError(data.error || 'History could not be loaded.')
      else {
        setError('')
        setEvents(data.events ?? [])
      }
    } catch {
      setError('History could not be loaded.')
    }
  }, [getToken, orderId])

  useEffect(() => {
    if (open && !events) void load()
  }, [open, events, load])

  async function addNote() {
    if (!text.trim() || saving) return
    setSaving(true)
    try {
      const token = await getToken()
      const response = await fetch('/api/admin?section=note', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ orderId, text: text.trim() }),
      })
      const data = (await response.json().catch(() => ({}))) as { error?: string }
      if (!response.ok) setError(data.error || 'The note could not be saved.')
      else {
        setText('')
        await load()
      }
    } catch {
      setError('The note could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  const notes = events?.filter((event) => event.kind === 'note').length ?? 0

  return (
    <details
      className="no-print mt-3 text-[13px]"
      onToggle={(event) => setOpen((event.target as HTMLDetailsElement).open)}
    >
      <summary className="cursor-pointer text-ink-soft underline-offset-4 hover:underline">
        History &amp; notes{notes ? ` · ${notes} ${notes === 1 ? 'note' : 'notes'}` : ''}
      </summary>
      <div className="mt-3 border-l border-rule pl-4">
        {error ? <p className="text-[#9b2c2c]">{error}</p> : null}
        {!events && !error ? <p className="text-ink-soft">Loading…</p> : null}
        {events ? (
          <ol className="space-y-1.5">
            {events.map((event) => (
              <li key={event.id} className="grid grid-cols-[7.5rem_5.5rem_1fr] gap-2">
                <span className="tabular-nums text-stone">{when(event.createdAt)}</span>
                <span className={cn('text-stone', event.kind === 'note' && 'text-ink')}>
                  {kindLabel[event.kind] ?? event.kind}
                </span>
                <span className={cn('font-light', event.kind === 'note' ? 'text-ink' : 'text-ink-soft')}>
                  {event.detail}
                  {event.adminEmail ? (
                    <span className="ml-1 text-stone">· {event.adminEmail.split('@')[0]}</span>
                  ) : null}
                </span>
              </li>
            ))}
          </ol>
        ) : null}
        <div className="mt-3 flex items-end gap-3">
          <label className="flex-1">
            <span className="sr-only">Add a private note</span>
            <input
              value={text}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') void addNote()
              }}
              maxLength={1000}
              placeholder="Add a private note (the customer never sees it)"
              className="w-full border-0 border-b border-rule bg-transparent py-1.5 text-[13px] font-light outline-none placeholder:text-stone/70 focus:border-ink"
            />
          </label>
          <button
            type="button"
            onClick={() => void addNote()}
            disabled={!text.trim() || saving}
            className="text-[11px] uppercase tracking-[0.2em] text-ink-soft hover:text-ink disabled:opacity-30"
          >
            {saving ? 'Saving…' : 'Add'}
          </button>
        </div>
        <p className="mt-2 text-[11px] text-stone">
          Stage changes are recorded from now on; earlier changes were not logged.
        </p>
      </div>
    </details>
  )
}
