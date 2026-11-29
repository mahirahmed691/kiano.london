import { useAuth } from '@clerk/react'
import { useCallback, useEffect, useState } from 'react'
import { AdminHelp } from '@/components/admin/AdminHelp'
import { Display } from '@/components/ui/Heading'
import { cn } from '@/lib/cn'
import { formatGbp } from '@/lib/money'

type Code = {
  id: string
  code: string
  active: boolean
  percentOff: number | null
  amountOffPence: number | null
  timesRedeemed: number
  maxRedemptions: number | null
  expiresAt: string
  firstOrderOnly: boolean
  createdAt: string
}

const field =
  'w-full border-0 border-b border-rule bg-transparent py-1.5 text-[14px] font-light outline-none placeholder:text-stone/70 focus:border-ink'
const label = 'block text-[10px] uppercase tracking-[0.22em] text-stone'

function offCopy(code: Code) {
  if (code.percentOff) return `${code.percentOff}% off`
  if (code.amountOffPence) return `${formatGbp(code.amountOffPence)} off`
  return '—'
}

function expired(code: Code) {
  return Boolean(code.expiresAt) && new Date(code.expiresAt).getTime() < Date.now()
}

export function AdminCodesPage() {
  const { getToken } = useAuth()
  const [codes, setCodes] = useState<Code[] | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({
    code: '',
    kind: 'percent' as 'percent' | 'amount',
    value: '10',
    max: '',
    expiresOn: '',
    firstOrderOnly: false,
  })

  const call = useCallback(
    async (init?: RequestInit) => {
      const token = await getToken()
      const response = await fetch('/api/admin?section=codes', {
        ...init,
        headers: {
          ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      })
      const data = (await response.json().catch(() => ({}))) as { codes?: Code[]; error?: string; code?: string }
      return { ok: response.ok, data }
    },
    [getToken],
  )

  const load = useCallback(async () => {
    try {
      const { ok, data } = await call()
      if (!ok) setError(data.error || 'Discount codes could not be loaded.')
      else {
        setError('')
        setCodes(data.codes ?? [])
      }
    } catch {
      setError('Discount codes could not be loaded.')
    }
  }, [call])

  useEffect(() => {
    void load()
  }, [load])

  async function create() {
    const value = Number(form.value)
    const payload = {
      action: 'create',
      code: form.code,
      ...(form.kind === 'percent'
        ? { percentOff: Math.round(value) }
        : { amountOffPence: Math.round(value * 100) }),
      ...(form.max ? { maxRedemptions: Math.round(Number(form.max)) } : {}),
      ...(form.expiresOn ? { expiresOn: form.expiresOn } : {}),
      firstOrderOnly: form.firstOrderOnly,
    }
    setBusy(true)
    setNotice('')
    try {
      const { ok, data } = await call({ method: 'POST', body: JSON.stringify(payload) })
      if (!ok) setError(data.error || 'The code could not be created.')
      else {
        setError('')
        setNotice(`${data.code} is live. Customers enter it on the Stripe payment page.`)
        setForm((current) => ({ ...current, code: '' }))
        await load()
      }
    } finally {
      setBusy(false)
    }
  }

  async function setActive(code: Code, active: boolean) {
    if (!active && !window.confirm(`Switch off ${code.code}? Customers can no longer use it.`)) return
    setBusy(true)
    try {
      const { ok, data } = await call({ method: 'POST', body: JSON.stringify({ action: 'active', id: code.id, active }) })
      if (!ok) setError(data.error || 'That could not be changed.')
      else await load()
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Display as="h1" className="mt-8 text-5xl md:text-6xl">
        Discount codes
      </Display>
      <AdminHelp>
        Codes are created in Stripe and work straight away: customers enter them on the Stripe
        payment page. Each code takes money off the order once (not delivery, unless the amount
        is larger than the pieces). Totals, invoices and Sales all use the price after the
        discount. Switching a code off stops new use; past orders are unchanged.
      </AdminHelp>

      {error ? (
        <p className="mt-6 border-l-2 border-[#9b2c2c] pl-3 text-[14px]" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="mt-6 border-l-2 border-ink pl-3 text-[14px]" role="status">
          {notice}
        </p>
      ) : null}

      <section className="mt-8 border border-rule p-5">
        <h2 className="text-[11px] uppercase tracking-[0.22em]">New code</h2>
        <div className="mt-4 grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
          <label>
            <span className={label}>Code</span>
            <input
              className={cn(field, 'uppercase')}
              value={form.code}
              onChange={(event) => setForm({ ...form, code: event.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '') })}
              placeholder="LAUNCH10"
              maxLength={30}
            />
          </label>
          <div>
            <span className={label}>Discount</span>
            <div className="flex items-end gap-2">
              <select
                className="border-0 border-b border-rule bg-transparent py-1.5 text-[14px] outline-none"
                value={form.kind}
                onChange={(event) =>
                  setForm({ ...form, kind: event.target.value as 'percent' | 'amount', value: event.target.value === 'percent' ? '10' : '10' })
                }
              >
                <option value="percent">% off</option>
                <option value="amount">£ off</option>
              </select>
              <input
                className={cn(field, 'w-24')}
                inputMode="decimal"
                value={form.value}
                onChange={(event) => setForm({ ...form, value: event.target.value })}
                aria-label={form.kind === 'percent' ? 'Percent off' : 'Pounds off'}
              />
            </div>
          </div>
          <label>
            <span className={label}>Usage limit (optional)</span>
            <input
              className={field}
              inputMode="numeric"
              value={form.max}
              onChange={(event) => setForm({ ...form, max: event.target.value.replace(/\D/g, '') })}
              placeholder="No limit"
            />
          </label>
          <label>
            <span className={label}>Expires after (optional)</span>
            <input
              className={field}
              type="date"
              value={form.expiresOn}
              onChange={(event) => setForm({ ...form, expiresOn: event.target.value })}
            />
          </label>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <label className="flex items-center gap-2 text-[13px] text-ink-soft">
            <input
              type="checkbox"
              checked={form.firstOrderOnly}
              onChange={(event) => setForm({ ...form, firstOrderOnly: event.target.checked })}
            />
            First order only
          </label>
          <button
            type="button"
            disabled={busy || form.code.length < 3 || !form.value}
            onClick={() => void create()}
            className="bg-ink px-4 py-2 text-[11px] uppercase tracking-[0.2em] text-ivory hover:opacity-85 disabled:opacity-30"
          >
            Create code
          </button>
        </div>
      </section>

      <section className="mt-10">
        <h2 className="mb-3 text-[11px] uppercase tracking-[0.22em]">Codes</h2>
        {!codes && !error ? <p className="text-[14px] text-ink-soft">Loading…</p> : null}
        {codes && codes.length === 0 ? (
          <p className="text-[14px] font-light text-ink-soft">No codes yet.</p>
        ) : null}
        {codes && codes.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[40rem] border-collapse text-left text-[14px] font-light">
              <thead>
                <tr className="border-b border-ink text-[10px] uppercase tracking-[0.22em] text-stone">
                  <th className="py-2 pr-4 font-normal">Code</th>
                  <th className="py-2 pr-4 font-normal">Discount</th>
                  <th className="py-2 pr-4 text-right font-normal">Used</th>
                  <th className="py-2 pr-4 font-normal">Expires</th>
                  <th className="py-2 pr-4 font-normal">Status</th>
                  <th className="py-2 font-normal">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rule">
                {codes.map((code) => {
                  const live = code.active && !expired(code) && !(code.maxRedemptions && code.timesRedeemed >= code.maxRedemptions)
                  return (
                    <tr key={code.id}>
                      <td className="py-2.5 pr-4 font-normal tracking-wide text-ink">
                        {code.code}
                        {code.firstOrderOnly ? <span className="ml-2 text-[11px] text-stone">first order</span> : null}
                      </td>
                      <td className="py-2.5 pr-4">{offCopy(code)}</td>
                      <td className="py-2.5 pr-4 text-right">
                        {code.timesRedeemed}
                        {code.maxRedemptions ? ` / ${code.maxRedemptions}` : ''}
                      </td>
                      <td className="py-2.5 pr-4 text-ink-soft">
                        {code.expiresAt
                          ? new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/London' }).format(new Date(code.expiresAt))
                          : 'Never'}
                      </td>
                      <td className={cn('py-2.5 pr-4', live ? 'text-ink' : 'text-stone')}>
                        {!code.active ? 'Off' : expired(code) ? 'Expired' : live ? 'Live' : 'Used up'}
                      </td>
                      <td className="py-2.5 text-right text-[12px]">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void setActive(code, !code.active)}
                          className="text-ink-soft underline underline-offset-4 hover:text-ink disabled:opacity-30"
                        >
                          {code.active ? 'Switch off' : 'Switch on'}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>
    </>
  )
}
