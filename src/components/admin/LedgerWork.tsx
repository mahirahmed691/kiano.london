import { useAuth, useUser } from '@clerk/react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { LedgerFilter } from '@/components/admin/LedgerFilter'
import { OrderHistory } from '@/components/admin/OrderHistory'
import { RefundControl } from '@/components/admin/RefundControl'
import { packingSteps } from '@/data/packing'
import { isAdminUser } from '@/lib/admin'
import {
  dueCopy,
  dueDay,
  formatDay,
  stageName,
  urgencyOf,
  workingDaysUntil,
  type Urgency,
} from '@/lib/admin-today'
import { formatOrderAddress, orderReference } from '@/lib/checkout'
import { cn } from '@/lib/cn'
import { downloadCsv, poundsCell } from '@/lib/csv'
import type { LedgerOrder } from '@/lib/ledger'
import { formatLedgerDate } from '@/lib/ledger'
import { formatGbpExact } from '@/lib/money'
import {
  asWorkStage,
  dispatchLine,
  formatNamedWeek,
  isFullyReturned,
  isPartReturned,
  isWorkBackwards,
  trackingLinkFor,
  workCopy,
  workStages,
  type WorkStage,
} from '@/lib/work'

const fieldClass =
  'w-full border-0 border-b border-rule bg-transparent py-1.5 text-[14px] font-light text-ink outline-none transition-colors duration-300 placeholder:text-stone/70 focus:border-ink'
const labelClass = 'text-[10px] uppercase tracking-[0.22em] text-stone'
const quietButton =
  'text-[11px] uppercase tracking-[0.2em] text-ink-soft underline-offset-4 transition-opacity hover:underline disabled:opacity-30'
const solidButton =
  'bg-ink px-3.5 py-2 text-[11px] uppercase tracking-[0.2em] text-ivory transition-opacity hover:opacity-85 disabled:opacity-30'

type DispatchDraft = {
  carrier: string
  tracking: string
  trackingHref: string
  readyWeek: string
  reason: string
}

const emptyDraft: DispatchDraft = { carrier: '', tracking: '', trackingHref: '', readyWeek: '', reason: '' }

type WorkView = 'open' | WorkStage | 'returned' | 'all'
type DueFilter = 'late' | 'soon' | ''

/** The usual next step. Waiting on cloth is a detour, not a step. */
const nextStage: Partial<Record<WorkStage, WorkStage>> = {
  reserved: 'cutting',
  cloth: 'cutting',
  cutting: 'packed',
  packed: 'sent',
}

function asWorkView(value: string | null): WorkView {
  if (value === 'all' || value === 'open' || value === 'returned') return value
  if (value && workStages.includes(value as WorkStage)) return value as WorkStage
  return 'open'
}

function asDue(value: string | null): DueFilter {
  return value === 'late' || value === 'soon' ? value : ''
}

function stageOf(order: LedgerOrder) {
  return asWorkStage(order.stage ?? 'reserved')
}

function isReturned(order: LedgerOrder) {
  return isFullyReturned(order.amountPence, order.refundedPence ?? 0)
}

function orderMatches(order: LedgerOrder, view: WorkView) {
  const stage = stageOf(order)
  const returned = isReturned(order)
  if (view === 'all') return true
  if (view === 'returned') return returned
  if (view === 'open') return !returned && stage !== 'sent'
  return !returned && stage === view
}

type Due = { day: string; daysLeft: number; urgency: Urgency }

/** Due only matters while the order is open. */
function dueOf(order: LedgerOrder): Due | null {
  if (isReturned(order) || stageOf(order) === 'sent') return null
  const day = dueDay(new Date(order.createdAt))
  const daysLeft = workingDaysUntil(day)
  return { day, daysLeft, urgency: urgencyOf(daysLeft) }
}

function searchText(order: LedgerOrder) {
  const address = order.shipping ? formatOrderAddress(order.shipping).join(' ') : ''
  return [
    order.customerName,
    order.email,
    order.invoiceNumber,
    orderReference(order.id),
    order.tracking,
    address,
    ...order.lines.map((line) => line.description),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
}

const dueTone: Record<Urgency, string> = {
  late: 'bg-[#9b2c2c] text-ivory',
  soon: 'bg-[#7a5c2e] text-ivory',
  ok: 'bg-ivory-deep text-ink-soft',
}

export function LedgerWork() {
  const { getToken, isSignedIn } = useAuth()
  const { user } = useUser()
  const [params, setParams] = useSearchParams()
  const view = asWorkView(params.get('stage'))
  const due = asDue(params.get('due'))
  const only = (params.get('order') ?? '').trim()
  const email = (params.get('email') ?? '').trim()
  const [query, setQuery] = useState(params.get('q') ?? '')
  const [orders, setOrders] = useState<LedgerOrder[]>([])
  const [drafts, setDrafts] = useState<Record<string, DispatchDraft>>({})
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set())
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())
  const [bulkStage, setBulkStage] = useState<WorkStage>('cutting')
  const [bulkCarrier, setBulkCarrier] = useState('Royal Mail')

  const load = useCallback(
    async (token: string | null) => {
      const search = new URLSearchParams({ section: 'work' })
      if (email) search.set('email', email)
      const response = await fetch(`/api/admin?${search.toString()}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      })
      const data = (await response.json()) as { orders?: LedgerOrder[]; error?: string }
      if (!response.ok) {
        setError(data.error || 'Orders could not be read.')
        return
      }
      setError('')
      const next = data.orders ?? []
      setOrders(next)
      // Keep anything half-typed for orders still on screen.
      setDrafts((current) =>
        Object.fromEntries(
          next.map((order) => [
            order.id,
            {
              carrier: order.carrier ?? '',
              tracking: order.tracking ?? '',
              trackingHref: order.trackingHref ?? '',
              readyWeek: order.readyWeek ?? '',
              reason: current[order.id]?.reason ?? '',
            },
          ]),
        ),
      )
      setSelected((current) => new Set([...current].filter((id) => next.some((o) => o.id === id))))
    },
    [email],
  )

  useEffect(() => {
    if (!isSignedIn || !isAdminUser(user)) return
    let cancelled = false
    async function read() {
      try {
        const token = await getToken()
        if (cancelled) return
        await load(token)
      } catch {
        if (!cancelled) setError('Orders could not be read.')
      }
    }
    void read()
    return () => {
      cancelled = true
    }
  }, [getToken, isSignedIn, user, load])

  // Search lives in the URL so a filtered list can be bookmarked or shared.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const next = new URLSearchParams(params)
      if (query.trim()) next.set('q', query.trim())
      else next.delete('q')
      if (next.toString() !== params.toString()) setParams(next, { replace: true })
    }, 250)
    return () => window.clearTimeout(timer)
  }, [query, params, setParams])

  function setParam(key: string, value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }

  function patchDraft(orderId: string, patch: Partial<DispatchDraft>) {
    setDrafts((current) => ({
      ...current,
      [orderId]: { ...emptyDraft, ...current[orderId], ...patch },
    }))
  }

  /** One POST per order, as before: each customer gets their own notice. */
  async function post(token: string | null, orderId: string, stage: WorkStage, draft: DispatchDraft) {
    const response = await fetch('/api/admin?section=work', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ orderId, stage, ...draft }),
    })
    const data = (await response.json().catch(() => ({}))) as { error?: string }
    return response.ok ? '' : data.error || 'Could not be saved.'
  }

  async function reload() {
    try {
      await load(await getToken())
    } catch {
      // The next action reloads anyway.
    }
  }

  async function setStage(orderId: string, stage: WorkStage) {
    setBusy(new Set([orderId]))
    setNotice('')
    try {
      const token = await getToken()
      const failure = await post(token, orderId, stage, drafts[orderId] ?? emptyDraft)
      if (failure) setError(failure)
      else setError('')
      await load(token)
    } catch {
      setError('Could not be saved.')
    } finally {
      setBusy(new Set())
    }
  }

  async function bulk(stage: WorkStage) {
    const chosen = orders.filter((order) => selected.has(order.id) && !isReturned(order))
    const moving = chosen.filter(
      (order) => stageOf(order) !== stage && !isWorkBackwards(stageOf(order), stage),
    )
    const skipped = chosen.length - moving.length
    if (moving.length === 0) {
      setNotice('Nothing to move: bulk only moves orders forward. Move one back from its own row.')
      return
    }
    if (
      stage === 'sent' &&
      !window.confirm(
        `Mark ${moving.length} ${moving.length === 1 ? 'order' : 'orders'} as sent? Each customer is told it has left.`,
      )
    ) {
      return
    }
    setBusy(new Set(moving.map((order) => order.id)))
    setNotice('')
    const failed: string[] = []
    try {
      const token = await getToken()
      for (const order of moving) {
        const draft = { ...emptyDraft, ...drafts[order.id] }
        if (stage === 'sent' && !draft.carrier.trim()) draft.carrier = bulkCarrier
        const failure = await post(token, order.id, stage, draft)
        if (failure) failed.push(`${order.customerName || orderReference(order.id)}: ${failure}`)
      }
      await load(token)
    } catch {
      failed.push('The connection dropped part way. Reload to see where it got to.')
    } finally {
      setBusy(new Set())
    }
    const done = moving.length - failed.length
    setSelected(new Set())
    setNotice(
      [
        `${done} moved to ${stageName[stage]}.`,
        skipped ? `${skipped} skipped (already there, or would move back).` : '',
        failed.length ? `Not moved: ${failed.join('; ')}` : '',
      ]
        .filter(Boolean)
        .join(' '),
    )
  }

  const needle = query.trim().toLowerCase()
  const visible = useMemo(() => {
    const rows = orders.filter((order) => {
      if (only) return order.id === only
      if (!orderMatches(order, due ? 'open' : view)) return false
      if (due && dueOf(order)?.urgency !== due && !(due === 'soon' && dueOf(order)?.urgency === 'late'))
        return false
      if (needle && !searchText(order).includes(needle)) return false
      return true
    })
    const open = view === 'open' || workStages.includes(view as WorkStage) || Boolean(due)
    if (open) {
      // Most urgent first while there is still work to do.
      rows.sort((a, b) => (dueOf(a)?.daysLeft ?? 999) - (dueOf(b)?.daysLeft ?? 999))
    }
    return rows
  }, [orders, view, due, only, needle])

  const counts = useMemo(() => {
    const next: Record<WorkView, number> = {
      open: 0,
      reserved: 0,
      cloth: 0,
      cutting: 0,
      packed: 0,
      sent: 0,
      returned: 0,
      all: orders.length,
    }
    for (const order of orders) {
      if (orderMatches(order, 'open')) next.open += 1
      if (orderMatches(order, 'returned')) next.returned += 1
      if (!isReturned(order)) next[stageOf(order)] += 1
    }
    return next
  }, [orders])

  const lateCount = useMemo(() => orders.filter((o) => dueOf(o)?.urgency === 'late').length, [orders])
  const selectable = visible.filter((order) => !isReturned(order))
  const allSelected = selectable.length > 0 && selectable.every((order) => selected.has(order.id))
  const selectedOrders = orders.filter((order) => selected.has(order.id))
  const missingTracking = selectedOrders.filter(
    (order) => !(drafts[order.id]?.tracking ?? '').trim(),
  ).length

  /** The orders on screen (current filter and search), for a spreadsheet. */
  function exportCsv() {
    const rows = visible.map((order) => {
      const stage = stageOf(order)
      const due = dueOf(order)
      const address = order.shipping ? formatOrderAddress(order.shipping).join(', ') : ''
      return [
        order.createdAt.slice(0, 10),
        order.invoiceNumber ?? '',
        orderReference(order.id),
        order.customerName,
        order.email,
        order.lines.map((line) => `${line.description} size ${line.size}${line.quantity > 1 ? ` x${line.quantity}` : ''}`).join('; '),
        poundsCell(order.amountPence),
        poundsCell(order.refundedPence ?? 0),
        isReturned(order) ? 'Returned' : stageName[stage],
        due ? due.day : '',
        order.carrier ?? '',
        order.tracking ?? '',
        address,
        order.note ?? '',
      ]
    })
    downloadCsv(`kiano-orders-${new Date().toISOString().slice(0, 10)}.csv`, [
      ['Date', 'Invoice', 'Reference', 'Customer', 'Email', 'Pieces', 'Total £', 'Refunded £', 'Stage', 'Send by', 'Carrier', 'Tracking', 'Address', 'Note'],
      ...rows,
    ])
  }

  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <div className="mt-6 pb-24">
      {error ? (
        <p className="mb-4 border-l-2 border-[#9b2c2c] pl-3 text-[14px] text-ink" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="mb-4 border-l-2 border-ink pl-3 text-[14px] text-ink" role="status">
          {notice}
        </p>
      ) : null}

      <div className="no-print flex flex-wrap items-end gap-x-6 gap-y-3">
        <label className="min-w-[16rem] flex-1">
          <span className={labelClass}>Search</span>
          <input
            type="search"
            className={fieldClass}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Name, email, invoice, postcode, tracking…"
          />
        </label>
        <Link
          to={email ? `/admin/work/table?email=${encodeURIComponent(email)}` : '/admin/work/table'}
          className={quietButton}
        >
          Print the table
        </Link>
        <button type="button" className={quietButton} onClick={exportCsv} disabled={visible.length === 0}>
          Download CSV
        </button>
      </div>

      <div className="mt-5">
        <LedgerFilter
          label="Show"
          value={due ? ('open' as WorkView) : view}
          onChange={(next) => {
            const nextParams = new URLSearchParams(params)
            nextParams.delete('due')
            nextParams.delete('order')
            if (next === 'open') nextParams.delete('stage')
            else nextParams.set('stage', next)
            setParams(nextParams, { replace: true })
          }}
          options={[
            { id: 'open', label: 'Open', count: counts.open },
            ...workStages.map((stage) => ({
              id: stage,
              label: stageName[stage],
              count: counts[stage],
            })),
            { id: 'returned', label: 'Returned', count: counts.returned },
            { id: 'all', label: 'All', count: counts.all },
          ]}
        />
        <p className="no-print mt-3 flex flex-wrap gap-x-5 gap-y-2 text-[12px]">
          <button
            type="button"
            onClick={() => setParam('due', due === 'late' ? '' : 'late')}
            className={cn(quietButton, due === 'late' && 'text-[#9b2c2c] underline')}
          >
            Late · {lateCount}
          </button>
          <button
            type="button"
            onClick={() => setParam('due', due === 'soon' ? '' : 'soon')}
            className={cn(quietButton, due === 'soon' && 'text-[#7a5c2e] underline')}
          >
            Due in 2 days or late
          </button>
        </p>
      </div>

      {email || only ? (
        <p className="mt-5 text-[14px] font-light text-ink-soft">
          {only ? 'One order.' : `Orders for ${email}.`}{' '}
          <button
            type="button"
            onClick={() => {
              const next = new URLSearchParams(params)
              next.delete('email')
              next.delete('order')
              setParams(next, { replace: true })
            }}
            className={quietButton}
          >
            Show all orders
          </button>
        </p>
      ) : null}

      <details className="no-print mt-5 text-[13px]">
        <summary className="cursor-pointer text-ink-soft underline underline-offset-4">
          Packing steps
        </summary>
        <ol className="mt-3 grid gap-4 sm:grid-cols-3">
          {packingSteps.map((step) => (
            <li key={step.number}>
              <p className={labelClass}>
                {step.number} · {step.title}
              </p>
              <p className="mt-1.5 font-light leading-relaxed text-ink-soft">{step.copy}</p>
            </li>
          ))}
        </ol>
      </details>

      {visible.length === 0 && !error ? (
        <p className="mt-8 text-[15px] font-light text-ink-soft">
          {orders.length === 0
            ? 'No paid orders yet.'
            : needle
              ? `Nothing matches “${query.trim()}”.`
              : 'Nothing here.'}
        </p>
      ) : (
        <>
          <label className="no-print mt-8 flex items-center gap-2 text-[12px] text-ink-soft">
            <input
              type="checkbox"
              checked={allSelected}
              onChange={() =>
                setSelected(allSelected ? new Set() : new Set(selectable.map((order) => order.id)))
              }
            />
            Select all {selectable.length} shown
          </label>
          <ul className="mt-2 divide-y divide-rule border-y border-ink">
            {visible.map((order) => (
              <OrderRow
                key={order.id}
                order={order}
                draft={{ ...emptyDraft, ...drafts[order.id] }}
                busy={busy.has(order.id)}
                selected={selected.has(order.id)}
                onToggle={() => toggle(order.id)}
                onDraft={(patch) => patchDraft(order.id, patch)}
                onStage={(stage) => void setStage(order.id, stage)}
                onReload={() => void reload()}
              />
            ))}
          </ul>
        </>
      )}

      {selected.size > 0 ? (
        <div className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-ink bg-ivory/97 px-5 py-3 backdrop-blur md:left-[var(--admin-nav)] md:px-10">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <p className="text-[13px]">
              <strong className="font-medium">{selected.size}</strong> selected
              <button type="button" className={cn(quietButton, 'ml-3')} onClick={() => setSelected(new Set())}>
                Clear
              </button>
            </p>
            <span className="flex items-center gap-2">
              <select
                className="border border-rule bg-ivory px-2 py-1.5 text-[13px]"
                value={bulkStage}
                onChange={(event) => setBulkStage(event.target.value as WorkStage)}
                aria-label="Move selected to"
              >
                {workStages
                  .filter((stage) => stage !== 'reserved' && stage !== 'sent')
                  .map((stage) => (
                    <option key={stage} value={stage}>
                      {stageName[stage]}
                    </option>
                  ))}
              </select>
              <button
                type="button"
                className={solidButton}
                disabled={busy.size > 0}
                onClick={() => void bulk(bulkStage)}
              >
                Move
              </button>
            </span>
            <span className="flex items-center gap-2">
              <input
                className="w-32 border border-rule bg-ivory px-2 py-1.5 text-[13px]"
                value={bulkCarrier}
                onChange={(event) => setBulkCarrier(event.target.value)}
                aria-label="Carrier for orders without one"
              />
              <button
                type="button"
                className={solidButton}
                disabled={busy.size > 0}
                onClick={() => void bulk('sent')}
              >
                Mark sent
              </button>
            </span>
            {missingTracking ? (
              <p className="text-[12px] text-[#7a5c2e]">
                {missingTracking} without a tracking number. Add it on the row first if it has one.
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  )
}

function OrderRow({
  order,
  draft,
  busy,
  selected,
  onToggle,
  onDraft,
  onStage,
  onReload,
}: {
  order: LedgerOrder
  draft: DispatchDraft
  busy: boolean
  selected: boolean
  onToggle: () => void
  onDraft: (patch: Partial<DispatchDraft>) => void
  onStage: (stage: WorkStage) => void
  onReload: () => void
}) {
  const stage = stageOf(order)
  const returned = isReturned(order)
  const part = isPartReturned(order.amountPence, order.refundedPence ?? 0)
  const address = order.shipping ? formatOrderAddress(order.shipping) : []
  const due = dueOf(order)
  const next = returned ? undefined : nextStage[stage]
  const showDispatch = !returned && (stage === 'packed' || stage === 'sent')

  return (
    <li className={cn('py-5', selected && 'bg-ivory-deep/60')}>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3">
        <input
          type="checkbox"
          className="no-print mt-1.5"
          checked={selected}
          disabled={returned}
          onChange={onToggle}
          aria-label={`Select ${order.customerName || order.email}`}
        />
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <p className="font-display text-xl font-light">
              {order.customerName || order.email}
              <span className="ml-3 align-middle text-[11px] uppercase tracking-[0.2em] text-stone">
                {returned ? 'Returned' : stageName[stage]}
                {part ? ' · part returned' : ''}
              </span>
            </p>
            <p className="flex items-baseline gap-3">
              {due ? (
                <span
                  className={cn('px-2 py-0.5 text-[11px] tabular-nums', dueTone[due.urgency])}
                  title={`Send by ${formatDay(due.day)}`}
                >
                  {dueCopy(due.daysLeft)}
                </span>
              ) : null}
              <span className="tabular-nums text-[15px]">{formatGbpExact(order.amountPence)}</span>
            </p>
          </div>
          <p className="mt-1 text-[12px] text-stone">
            {formatLedgerDate(order.createdAt)} · {orderReference(order.id)}
            {order.invoiceNumber ? ` · ${order.invoiceNumber}` : ''}
            {order.customerName && order.customerName !== order.email ? ` · ${order.email}` : ''}
          </p>

          <div className="mt-3 grid gap-x-8 gap-y-2 text-[14px] font-light md:grid-cols-2">
            <ul>
              {order.lines.map((line, index) => (
                <li key={`${line.productId}-${index}`}>
                  {line.description} · <strong className="font-medium">size {line.size}</strong>
                  {line.quantity > 1 ? ` · ×${line.quantity}` : ''}
                </li>
              ))}
            </ul>
            <p className="leading-snug text-ink-soft">
              {address.length > 0 ? address.join(', ') : 'No delivery address on this order.'}
            </p>
          </div>

          {order.note ? (
            <p className="mt-2 border-l-2 border-bronze pl-2 text-[14px] font-light">Note: {order.note}</p>
          ) : null}
          {!returned && order.stageNote ? (
            <p className="mt-2 text-[13px] text-ink">Held back: {order.stageNote}</p>
          ) : null}
          {!returned && order.readyWeek ? (
            <p className="mt-1 text-[13px] text-ink-soft">
              Ready week of {formatNamedWeek(order.readyWeek)}
            </p>
          ) : null}
          {stage === 'sent' && !returned ? (
            <p className="mt-1 text-[13px] text-ink-soft">
              {dispatchLine(order.carrier ?? '', order.tracking ?? '')}
            </p>
          ) : null}

          {returned ? (
            <p className="mt-2 text-[13px] text-ink-soft">Returned. The size is back in stock.</p>
          ) : (
            <div className="no-print mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
              {next && next !== 'sent' ? (
                <button
                  type="button"
                  className={solidButton}
                  disabled={busy}
                  onClick={() => onStage(next)}
                >
                  {busy ? 'Saving…' : `Mark ${stageName[next].toLowerCase()}`}
                </button>
              ) : null}
              <Link to={`/admin/work/card?id=${encodeURIComponent(order.id)}`} className={quietButton}>
                Packing card
              </Link>
              <Link to={`/admin/work/box?id=${encodeURIComponent(order.id)}`} className={quietButton}>
                Address label
              </Link>
              {order.invoiceNumber ? (
                <Link to={`/admin/invoices/${order.invoiceNumber}`} className={quietButton}>
                  Invoice
                </Link>
              ) : null}
            </div>
          )}

          {showDispatch ? (
            <div className="no-print mt-4 grid items-end gap-x-5 gap-y-3 sm:grid-cols-[10rem_1fr_1fr_auto]">
              <label>
                <span className={labelClass}>Carrier</span>
                <input
                  className={fieldClass}
                  value={draft.carrier}
                  onChange={(event) => onDraft({ carrier: event.target.value })}
                  placeholder="Royal Mail"
                />
              </label>
              <label>
                <span className={labelClass}>Tracking number</span>
                <input
                  className={fieldClass}
                  value={draft.tracking}
                  onChange={(event) => onDraft({ tracking: event.target.value })}
                />
              </label>
              <label>
                <span className={labelClass}>Tracking link (optional)</span>
                <input
                  className={fieldClass}
                  value={draft.trackingHref}
                  onChange={(event) => onDraft({ trackingHref: event.target.value })}
                  placeholder={
                    trackingLinkFor(draft.carrier, draft.tracking)
                      ? 'Added for you from the number'
                      : 'https:// (Royal Mail & Parcelforce: automatic)'
                  }
                  inputMode="url"
                />
              </label>
              <button
                type="button"
                className={solidButton}
                disabled={busy}
                onClick={() => onStage('sent')}
              >
                {stage === 'sent' ? 'Update tracking' : 'Mark sent'}
              </button>
            </div>
          ) : null}

          <OrderHistory orderId={order.id} />
          <RefundControl
            orderId={order.id}
            customer={order.customerName || order.email}
            amountPence={order.amountPence}
            refundedPence={order.refundedPence ?? 0}
            onDone={onReload}
          />

          {returned ? null : (
            <details className="no-print mt-4 text-[13px]">
              <summary className="cursor-pointer text-ink-soft underline-offset-4 hover:underline">
                Other stage, ready week, or move back
              </summary>
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
                {workStages.map((option) => {
                  const back = isWorkBackwards(stage, option)
                  return (
                    <button
                      key={option}
                      type="button"
                      disabled={busy || option === stage || (back && !draft.reason.trim())}
                      onClick={() => onStage(option)}
                      className={cn(quietButton, option === stage && 'text-ink underline')}
                      title={back && !draft.reason.trim() ? 'Add a reason below to move back' : undefined}
                    >
                      {stageName[option]}
                    </button>
                  )
                })}
              </div>
              {stage === 'sent' ? null : (
                <div className="mt-3 grid items-end gap-x-5 gap-y-3 sm:grid-cols-[12rem_1fr_auto]">
                  <label>
                    <span className={labelClass}>Ready week</span>
                    <input
                      className={fieldClass}
                      type="date"
                      value={draft.readyWeek}
                      onChange={(event) => onDraft({ readyWeek: event.target.value })}
                    />
                  </label>
                  <label>
                    <span className={labelClass}>Reason (needed to move back; the customer sees it)</span>
                    <input
                      className={fieldClass}
                      value={draft.reason}
                      onChange={(event) => onDraft({ reason: event.target.value })}
                    />
                  </label>
                  <button
                    type="button"
                    className={quietButton}
                    disabled={busy || !draft.readyWeek}
                    onClick={() => onStage(stage)}
                  >
                    Save ready week
                  </button>
                </div>
              )}
              <p className="mt-2 text-[12px] text-stone">{workCopy[stage].line}</p>
            </details>
          )}
        </div>
      </div>
    </li>
  )
}
