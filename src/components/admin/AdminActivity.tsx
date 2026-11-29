import { useAuth } from '@clerk/react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AdminIcon, type AdminIconName } from '@/components/admin/AdminIcon'

type Notice = {
  id: string
  audience: 'admin' | 'member'
  kind: string
  title: string
  body: string
  href: string
  createdAt: string
}

const iconFor: Record<string, AdminIconName> = {
  order: 'orders',
  work: 'orders',
  return: 'invoices',
  cut: 'stock',
  wait: 'messages',
  visit: 'messages',
  member: 'customers',
  list: 'list',
}

function ago(iso: string, now = Date.now()) {
  const minutes = Math.round((now - new Date(iso).getTime()) / 60000)
  if (!Number.isFinite(minutes)) return ''
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} h ago`
  const days = Math.round(hours / 24)
  if (days < 7) return `${days} d ago`
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(new Date(iso))
}

/** The last few things that happened, from the same notices as the Updates bell. */
export function AdminActivity({ limit = 8 }: { limit?: number }) {
  const { getToken } = useAuth()
  const [notices, setNotices] = useState<Notice[] | null>(null)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const token = await getToken()
        const response = await fetch('/api/notices', {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        })
        const data = (await response.json()) as { notices?: Notice[] }
        if (!cancelled) setNotices(response.ok ? (data.notices ?? []) : [])
      } catch {
        if (!cancelled) setNotices([])
      }
    })()
    return () => {
      cancelled = true
    }
  }, [getToken])

  const rows = (notices ?? []).filter((notice) => notice.audience === 'admin').slice(0, limit)

  if (!notices) return <p className="text-[14px] font-light text-ink-soft">Loading…</p>
  if (rows.length === 0) {
    return <p className="text-[14px] font-light text-ink-soft">Nothing yet. Orders and messages appear here.</p>
  }

  return (
    <ul className="divide-y divide-rule border-y border-rule">
      {rows.map((notice) => {
        const local = notice.href.startsWith('/')
        const inner = (
          <>
            <AdminIcon name={iconFor[notice.kind] ?? 'today'} className="mt-0.5 size-4 shrink-0 text-stone" />
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] text-ink">{notice.title}</span>
              <span className="block truncate text-[12px] font-light text-ink-soft">{notice.body}</span>
            </span>
            <span className="shrink-0 text-[12px] text-stone" title={new Date(notice.createdAt).toLocaleString('en-GB')}>
              {ago(notice.createdAt)}
            </span>
          </>
        )
        const className = 'flex items-start gap-3 py-2.5 transition-colors hover:bg-ivory-deep'
        return (
          <li key={notice.id}>
            {local ? (
              <Link to={notice.href} className={className}>
                {inner}
              </Link>
            ) : (
              <div className={className}>{inner}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
