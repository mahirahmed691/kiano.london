import { useAuth } from '@clerk/react'
import { useEffect, useState } from 'react'
import { cn } from '@/lib/cn'

type Check = {
  area: string
  name: string
  status: 'ok' | 'warn' | 'missing'
  detail: string
  fix?: string
}

const mark: Record<Check['status'], { label: string; tone: string }> = {
  ok: { label: 'OK', tone: 'text-ink-soft' },
  warn: { label: 'Needs attention', tone: 'text-[#7a5c2e]' },
  missing: { label: 'Missing', tone: 'text-[#9b2c2c]' },
}

/** Setup check: which settings are in place. Problems open the panel. */
export function AdminHealth() {
  const { getToken } = useAuth()
  const [checks, setChecks] = useState<Check[] | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const token = await getToken()
        const response = await fetch('/api/admin?section=health', {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        })
        const data = (await response.json()) as { checks?: Check[] }
        if (cancelled) return
        if (!response.ok) setFailed(true)
        else setChecks(data.checks ?? [])
      } catch {
        if (!cancelled) setFailed(true)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [getToken])

  if (failed) return <p className="text-[14px] font-light text-ink-soft">The setup check could not run.</p>
  if (!checks) return <p className="text-[14px] font-light text-ink-soft">Checking setup…</p>

  const problems = checks.filter((check) => check.status !== 'ok')
  const ordered = [...problems, ...checks.filter((check) => check.status === 'ok')]

  return (
    <details open={problems.length > 0} className="group">
      <summary className="cursor-pointer list-none text-[14px] [&::-webkit-details-marker]:hidden">
        {problems.length === 0 ? (
          <span className="text-ink-soft">All {checks.length} checks OK</span>
        ) : (
          <span className={problems.some((c) => c.status === 'missing') ? 'text-[#9b2c2c]' : 'text-[#7a5c2e]'}>
            {problems.length} of {checks.length} {problems.length === 1 ? 'needs' : 'need'} attention
          </span>
        )}
        <span className="ml-2 text-[12px] text-stone underline underline-offset-4 group-open:hidden">Show</span>
        <span className="ml-2 hidden text-[12px] text-stone underline underline-offset-4 group-open:inline">Hide</span>
      </summary>
      <ul className="mt-3 divide-y divide-rule border-y border-rule">
        {ordered.map((check) => (
          <li key={`${check.area}-${check.name}`} className="grid gap-x-4 gap-y-0.5 py-2.5 sm:grid-cols-[9rem_1fr_auto]">
            <p className="text-[10px] uppercase tracking-[0.22em] text-stone sm:pt-1">{check.area}</p>
            <div>
              <p className="text-[14px] text-ink">{check.name}</p>
              <p className="text-[13px] font-light text-ink-soft">{check.detail}</p>
              {check.fix && check.status !== 'ok' ? (
                <p className="mt-0.5 text-[12px] text-ink">{check.fix}</p>
              ) : check.fix ? (
                <p className="mt-0.5 text-[12px] text-stone">{check.fix}</p>
              ) : null}
            </div>
            <p className={cn('text-[12px] sm:text-right', mark[check.status].tone)}>{mark[check.status].label}</p>
          </li>
        ))}
      </ul>
    </details>
  )
}
