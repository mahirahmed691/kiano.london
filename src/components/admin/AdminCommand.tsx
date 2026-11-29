import { useAuth } from '@clerk/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AdminIcon, type AdminIconName } from '@/components/admin/AdminIcon'
import { ledgerNav } from '@/data/admin-nav'
import { stageName } from '@/lib/admin-today'
import { formatOrderAddress, orderReference } from '@/lib/checkout'
import { cn } from '@/lib/cn'
import type { LedgerOrder } from '@/lib/ledger'
import { formatGbpExact } from '@/lib/money'
import { asWorkStage } from '@/lib/work'

/** Fired by the "Search" button in the admin bar. */
export const openAdminSearch = 'kiano-admin-search'

type Result = {
  id: string
  icon: AdminIconName
  title: string
  detail: string
  to: string
  group: 'Pages' | 'Actions' | 'Orders'
  haystack: string
}

const actions: Result[] = [
  {
    id: 'act-table',
    icon: 'orders',
    title: 'Print the packing table',
    detail: 'Every order still to send',
    to: '/admin/work/table',
    group: 'Actions',
    haystack: 'print packing table orders',
  },
  {
    id: 'act-stock',
    icon: 'stock',
    title: 'Print the stock sheet',
    detail: 'Stock by colour and size',
    to: '/admin/cuts/book',
    group: 'Actions',
    haystack: 'print stock sheet',
  },
  {
    id: 'act-late',
    icon: 'orders',
    title: 'Late orders',
    detail: 'Past the 10-day promise',
    to: '/admin/work?due=late',
    group: 'Actions',
    haystack: 'late overdue orders',
  },
  {
    id: 'act-packed',
    icon: 'orders',
    title: 'Packed, to send',
    detail: 'Add tracking and mark sent',
    to: '/admin/work?stage=packed',
    group: 'Actions',
    haystack: 'packed to send dispatch tracking',
  },
  {
    id: 'act-shop',
    icon: 'shop',
    title: 'View the shop',
    detail: 'kiano.london',
    to: '/',
    group: 'Actions',
    haystack: 'view shop site home',
  },
]

const pages: Result[] = ledgerNav.map((item) => ({
  id: `page-${item.to}`,
  icon: item.icon,
  title: item.label,
  detail: item.line,
  to: item.to,
  group: 'Pages',
  haystack: `${item.label} ${item.line}`.toLowerCase(),
}))

function orderResult(order: LedgerOrder): Result {
  const address = order.shipping ? formatOrderAddress(order.shipping).join(' ') : ''
  const returned = (order.refundedPence ?? 0) >= order.amountPence
  return {
    id: `order-${order.id}`,
    icon: 'orders',
    title: order.customerName || order.email,
    detail: [
      order.invoiceNumber ?? orderReference(order.id),
      returned ? 'Returned' : stageName[asWorkStage(order.stage ?? 'reserved')],
      formatGbpExact(order.amountPence),
    ].join(' · '),
    to: `/admin/work?order=${encodeURIComponent(order.id)}`,
    group: 'Orders',
    haystack: [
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
      .toLowerCase(),
  }
}

function matches(result: Result, terms: string[]) {
  return terms.every((term) => result.haystack.includes(term))
}

export function AdminCommand() {
  const { getToken } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [orders, setOrders] = useState<LedgerOrder[] | null>(null)
  const [loadingOrders, setLoadingOrders] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLUListElement>(null)

  // ⌘K / Ctrl+K anywhere, and the bar's Search button.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setOpen((value) => !value)
      }
    }
    const onOpen = () => setOpen(true)
    window.addEventListener('keydown', onKey)
    window.addEventListener(openAdminSearch, onOpen)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener(openAdminSearch, onOpen)
    }
  }, [])

  // Fresh box each time it opens. Kept apart from the fetch below, so orders arriving
  // never wipe what has been typed.
  useEffect(() => {
    if (!open) return
    setQuery('')
    setActive(0)
    window.setTimeout(() => input.current?.focus(), 0)
  }, [open])

  useEffect(() => {
    // Orders are read the first time the search opens, then kept for the visit.
    if (!open || orders || loadingOrders) return
    setLoadingOrders(true)
    void (async () => {
      try {
        const token = await getToken()
        const response = await fetch('/api/admin?section=work', {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        })
        const data = (await response.json()) as { orders?: LedgerOrder[] }
        setOrders(response.ok ? (data.orders ?? []) : [])
      } catch {
        setOrders([])
      } finally {
        setLoadingOrders(false)
      }
    })()
  }, [open, orders, loadingOrders, getToken])

  const results = useMemo(() => {
    const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
    const orderResults = (orders ?? []).map(orderResult)
    if (terms.length === 0) return [...pages, ...actions]
    return [
      ...pages.filter((r) => matches(r, terms)),
      ...actions.filter((r) => matches(r, terms)),
      ...orderResults.filter((r) => matches(r, terms)).slice(0, 8),
    ]
  }, [query, orders])

  useEffect(() => {
    setActive((value) => Math.min(value, Math.max(0, results.length - 1)))
  }, [results.length])

  useEffect(() => {
    list.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active])

  function go(result: Result | undefined) {
    if (!result) return
    setOpen(false)
    navigate(result.to)
  }

  if (!open) return null

  let lastGroup = ''
  return (
    <div
      className="fixed inset-0 z-[60] flex items-start justify-center bg-ink/30 px-4 pt-[12vh] backdrop-blur-[2px] print:hidden"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) setOpen(false)
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search the admin"
        className="w-full max-w-xl border border-ink bg-ivory shadow-[0_20px_60px_rgba(0,0,0,0.18)]"
      >
        <div className="flex items-center gap-3 border-b border-rule px-4">
          <svg
            viewBox="0 0 24 24"
            className="size-4 shrink-0 text-stone"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
            strokeLinecap="round"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="6.5" />
            <path d="m16 16 4.5 4.5" />
          </svg>
          <input
            ref={input}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setActive(0)
            }}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown') {
                event.preventDefault()
                setActive((value) => Math.min(value + 1, results.length - 1))
              } else if (event.key === 'ArrowUp') {
                event.preventDefault()
                setActive((value) => Math.max(value - 1, 0))
              } else if (event.key === 'Enter') {
                event.preventDefault()
                go(results[active])
              } else if (event.key === 'Escape') {
                setOpen(false)
              }
            }}
            placeholder="Go to a page, or find an order by name, invoice, postcode…"
            className="h-12 w-full bg-transparent text-[15px] font-light outline-none placeholder:text-stone/80"
            role="combobox"
            aria-expanded="true"
            aria-controls="admin-search-results"
            aria-activedescendant={results[active] ? `admin-search-${active}` : undefined}
          />
          <kbd className="hidden shrink-0 border border-rule px-1.5 py-0.5 text-[10px] text-stone sm:block">
            Esc
          </kbd>
        </div>
        <ul ref={list} id="admin-search-results" role="listbox" className="max-h-[55vh] overflow-y-auto py-2">
          {results.length === 0 ? (
            <li className="px-4 py-6 text-[14px] font-light text-ink-soft">
              {loadingOrders ? 'Loading orders…' : `Nothing matches “${query.trim()}”.`}
            </li>
          ) : (
            results.map((result, index) => {
              const heading = result.group !== lastGroup ? result.group : ''
              lastGroup = result.group
              return (
                <li key={result.id} role="presentation">
                  {heading ? (
                    <p className="px-4 pb-1 pt-3 text-[10px] uppercase tracking-[0.22em] text-stone">
                      {heading}
                    </p>
                  ) : null}
                  <button
                    type="button"
                    id={`admin-search-${index}`}
                    data-index={index}
                    role="option"
                    aria-selected={index === active}
                    onMouseMove={() => setActive(index)}
                    onClick={() => go(result)}
                    className={cn(
                      'flex w-full items-center gap-3 px-4 py-2 text-left transition-colors',
                      index === active ? 'bg-ink text-ivory' : 'text-ink',
                    )}
                  >
                    <AdminIcon name={result.icon} className="size-4 shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px]">{result.title}</span>
                      <span
                        className={cn(
                          'block truncate text-[12px] font-light',
                          index === active ? 'text-ivory/70' : 'text-ink-soft',
                        )}
                      >
                        {result.detail}
                      </span>
                    </span>
                    {index === active ? <span className="text-[11px] text-ivory/70">↵</span> : null}
                  </button>
                </li>
              )
            })
          )}
          {query.trim() && loadingOrders && results.length > 0 ? (
            <li className="px-4 py-2 text-[12px] text-stone">Loading orders…</li>
          ) : null}
        </ul>
      </div>
    </div>
  )
}
