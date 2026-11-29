import { useAuth, useUser } from '@clerk/react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { isAdminUser } from '@/lib/admin'
import { cn } from '@/lib/cn'
import { downloadCsv, poundsCell } from '@/lib/csv'
import type { LedgerMember } from '@/lib/ledger'
import { formatLedgerDate } from '@/lib/ledger'
import { formatGbp } from '@/lib/money'

type Sort = 'recent' | 'spent' | 'orders' | 'name'

const sortLabel: Record<Sort, string> = {
  recent: 'Most recent',
  spent: 'Most spent',
  orders: 'Most orders',
  name: 'Name',
}

export function LedgerMembers() {
  const { getToken, isSignedIn } = useAuth()
  const { user } = useUser()
  const [members, setMembers] = useState<LedgerMember[] | null>(null)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<Sort>('recent')

  useEffect(() => {
    if (!isSignedIn || !isAdminUser(user)) return
    let cancelled = false
    async function load() {
      try {
        const token = await getToken()
        const response = await fetch('/api/admin?section=members', {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        })
        const data = (await response.json()) as { members?: LedgerMember[]; error?: string }
        if (cancelled) return
        if (!response.ok) {
          setError(data.error || 'Customers could not be loaded.')
          return
        }
        setMembers(data.members ?? [])
      } catch {
        if (!cancelled) setError('Customers could not be loaded.')
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [getToken, isSignedIn, user])

  const rows = useMemo(() => {
    const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
    const list = (members ?? []).filter((row) => {
      const hay = `${row.name} ${row.email}`.toLowerCase()
      return terms.every((term) => hay.includes(term))
    })
    const spent = (row: LedgerMember) => row.spentPence ?? 0
    const recent = (row: LedgerMember) => row.lastPaidAt || row.createdAt
    return [...list].sort((a, b) => {
      if (sort === 'spent') return spent(b) - spent(a)
      if (sort === 'orders') return b.orders - a.orders
      if (sort === 'name') return (a.name || a.email).localeCompare(b.name || b.email)
      return recent(b).localeCompare(recent(a))
    })
  }, [members, query, sort])

  if (error) {
    return (
      <p className="mt-6 text-[15px] font-light text-ink" role="alert">
        {error}
      </p>
    )
  }
  if (!members) {
    return <p className="mt-6 text-[15px] font-light text-ink-soft">Loading customers…</p>
  }

  const buyers = members.filter((row) => row.orders > 0)
  const withAccounts = members.filter((row) => row.hasAccount !== false).length
  const repeat = members.filter((row) => row.orders > 1).length
  const totalSpent = members.reduce((sum, row) => sum + (row.spentPence ?? 0), 0)

  return (
    <div className="mt-6">
      <dl className="grid grid-cols-2 gap-4 border-y border-rule py-4 sm:grid-cols-4">
        {[
          ['Customers', members.length, `${buyers.length} have ordered`],
          ['With an account', withAccounts, `${members.length - withAccounts} guest checkout`],
          ['Repeat customers', repeat, 'two or more orders'],
          ['Total spent', formatGbp(totalSpent), 'after refunds'],
        ].map(([label, value, note]) => (
          <div key={String(label)}>
            <dt className="text-[10px] uppercase tracking-[0.22em] text-stone">{label}</dt>
            <dd className="mt-1 font-display text-2xl">{value}</dd>
            <dd className="text-[12px] font-light text-ink-soft">{note}</dd>
          </div>
        ))}
      </dl>

      <div className="no-print mt-5 flex flex-wrap items-end gap-x-6 gap-y-3">
        <label className="min-w-[14rem] flex-1">
          <span className="text-[10px] uppercase tracking-[0.22em] text-stone">Search</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Name or email"
            className="w-full border-0 border-b border-rule bg-transparent py-1.5 text-[14px] font-light outline-none placeholder:text-stone/70 focus:border-ink"
          />
        </label>
        <button
          type="button"
          onClick={() =>
            downloadCsv(`kiano-customers-${new Date().toISOString().slice(0, 10)}.csv`, [
              ['Name', 'Email', 'Account', 'Orders', 'Spent £', 'Last order', 'First seen'],
              ...rows.map((row) => [
                row.name,
                row.email,
                row.hasAccount === false ? 'Guest' : 'Yes',
                row.orders,
                poundsCell(row.spentPence ?? 0),
                row.lastPaidAt.slice(0, 10),
                row.createdAt.slice(0, 10),
              ]),
            ])
          }
          className="text-[12px] text-ink-soft underline underline-offset-4 hover:text-ink"
        >
          Download CSV
        </button>
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-[12px]">
          <span className="text-stone">Sort:</span>
          {(Object.keys(sortLabel) as Sort[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setSort(key)}
              className={cn(
                'underline-offset-4 transition-colors hover:text-ink',
                sort === key ? 'text-ink underline' : 'text-ink-soft',
              )}
            >
              {sortLabel[key]}
            </button>
          ))}
        </p>
      </div>

      {rows.length === 0 ? (
        <p className="mt-8 text-[15px] font-light text-ink-soft">
          {members.length === 0 ? 'No customers yet.' : `Nobody matches “${query.trim()}”.`}
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[44rem] border-collapse text-left text-[14px] font-light">
            <thead>
              <tr className="border-b border-ink text-[10px] uppercase tracking-[0.22em] text-stone">
                <th className="py-2 pr-4 font-normal">Customer</th>
                <th className="py-2 pr-4 text-right font-normal">Orders</th>
                <th className="py-2 pr-4 text-right font-normal">Spent</th>
                <th className="py-2 pr-4 font-normal">Last order</th>
                <th className="py-2 font-normal">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule">
              {rows.map((row) => (
                <tr key={row.email}>
                  <td className="py-3 pr-4">
                    <p className="text-[15px] text-ink">{row.name || row.email}</p>
                    <p className="text-[12px] text-ink-soft">
                      {row.name ? `${row.email} · ` : ''}
                      {row.hasAccount === false ? 'Guest' : `Account since ${formatLedgerDate(row.createdAt)}`}
                    </p>
                  </td>
                  <td className="py-3 pr-4 text-right">{row.orders}</td>
                  <td className="py-3 pr-4 text-right">
                    {row.spentPence ? formatGbp(row.spentPence) : '—'}
                  </td>
                  <td className="py-3 pr-4 text-ink-soft">
                    {row.lastPaidAt ? formatLedgerDate(row.lastPaidAt) : 'No orders yet'}
                  </td>
                  <td className="no-print py-3 text-right text-[12px]">
                    <span className="inline-flex gap-4">
                      {row.orders > 0 ? (
                        <Link
                          to={`/admin/work?email=${encodeURIComponent(row.email)}&stage=all`}
                          className="text-ink-soft underline underline-offset-4 hover:text-ink"
                        >
                          Orders
                        </Link>
                      ) : null}
                      <a
                        href={`mailto:${row.email}`}
                        className="text-ink-soft underline underline-offset-4 hover:text-ink"
                      >
                        Email
                      </a>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
