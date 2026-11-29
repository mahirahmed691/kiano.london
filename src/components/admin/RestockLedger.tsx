import { useAuth, useUser } from '@clerk/react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { LedgerFold } from '@/components/admin/LedgerFold'
import { getProduct, products, productLineName, thobeSizes } from '@/data/products'
import { isAdminUser } from '@/lib/admin'
import { cn } from '@/lib/cn'
import type { StockMovement } from '@/lib/ledger'
import { formatLedgerDate } from '@/lib/ledger'

type Cut = {
  productId: string
  size: number
  quantity: number
}

function emptyBook() {
  const book: Record<string, Record<number, string>> = {}
  for (const product of products) {
    book[product.id] = {}
    for (const size of thobeSizes) book[product.id][size] = '0'
  }
  return book
}

export function RestockLedger() {
  const { getToken, isSignedIn } = useAuth()
  const { user } = useUser()
  const [book, setBook] = useState<Record<string, Record<number, string>>>(emptyBook)
  const [saved, setSaved] = useState<Record<string, Record<number, number>>>({})
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [note, setNote] = useState('')
  const [movements, setMovements] = useState<StockMovement[]>([])
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!isSignedIn || !isAdminUser(user)) return
    let cancelled = false

    async function load() {
      try {
        const token = await getToken()
        const response = await fetch('/api/admin-inventory', {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        })
        const data = (await response.json()) as {
          cuts?: Cut[]
          movements?: StockMovement[]
          error?: string
        }
        if (cancelled) return
        if (!response.ok) {
          setError(data.error || 'Stock could not be loaded.')
          return
        }

        const next = emptyBook()
        const snapshot: Record<string, Record<number, number>> = {}
        for (const cut of data.cuts ?? []) {
          if (!next[cut.productId]) continue
          next[cut.productId][cut.size] = String(cut.quantity)
          snapshot[cut.productId] ??= {}
          snapshot[cut.productId][cut.size] = cut.quantity
        }
        setBook(next)
        setSaved(snapshot)
        setMovements(data.movements ?? [])
        setReady(true)
      } catch {
        if (!cancelled) setError('Stock could not be loaded.')
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [getToken, isSignedIn, user])

  useEffect(() => {
    if (!ready) return
    const id = window.location.hash.replace(/^#/, '')
    if (!id) return
    document.getElementById(id)?.scrollIntoView({ block: 'start' })
  }, [ready])

  const [justSaved, setJustSaved] = useState('')

  async function keepCut(productId: string, size: number, override?: string) {
    const raw = override ?? book[productId]?.[size] ?? '0'
    if (raw.trim() === '') {
      setBook((current) => ({
        ...current,
        [productId]: { ...current[productId], [size]: String(saved[productId]?.[size] ?? 0) },
      }))
      return
    }
    const quantity = Number(raw)
    if (!Number.isInteger(quantity) || quantity < 0 || quantity > 999) {
      setError('Enter a whole number from 0 to 999.')
      return
    }
    if (saved[productId]?.[size] === quantity) return

    try {
      const token = await getToken()
      const response = await fetch('/api/admin-inventory', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ productId, size, quantity, note: note.trim() }),
      })
      const data = (await response.json()) as { error?: string }
      if (!response.ok) {
        setError(data.error || 'That change could not be saved.')
        return
      }
      setSaved((current) => ({
        ...current,
        [productId]: { ...current[productId], [size]: quantity },
      }))
      setError('')
      const product = getProduct(productId)
      setNotice(`Saved: ${product ? productLineName(product) : productId}, size ${size} → ${quantity}.`)
      const key = `${productId}-${size}`
      setJustSaved(key)
      window.setTimeout(() => setJustSaved((current) => (current === key ? '' : current)), 1800)
      const bookResponse = await fetch('/api/admin-inventory', {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      })
      const bookData = (await bookResponse.json()) as { movements?: StockMovement[] }
      if (bookResponse.ok) setMovements(bookData.movements ?? [])
    } catch {
      setError('That change could not be saved.')
    }
  }

  function step(productId: string, size: number, delta: number) {
    const current = Number(book[productId]?.[size] ?? '0')
    const next = String(Math.max(0, Math.min(999, (Number.isFinite(current) ? current : 0) + delta)))
    setBook((value) => ({ ...value, [productId]: { ...value[productId], [size]: next } }))
    void keepCut(productId, size, next)
  }

  if (error && !ready) {
    return (
      <p className="mt-8 text-[15px] font-light text-ink" role="alert">
        {error}
      </p>
    )
  }

  if (!ready) {
    return <p className="mt-8 text-[15px] font-light text-ink-soft">Loading stock…</p>
  }

  const left = (productId: string, size: number) => saved[productId]?.[size] ?? 0
  const rowTotal = (productId: string) => thobeSizes.reduce((sum, size) => sum + left(productId, size), 0)
  const sizeTotal = (size: number) => products.reduce((sum, product) => sum + left(product.id, size), 0)
  const grandTotal = products.reduce((sum, product) => sum + rowTotal(product.id), 0)
  const soldOut = products.flatMap((product) =>
    thobeSizes.filter((size) => left(product.id, size) <= 0).map((size) => ({ product, size })),
  )
  const movementName: Record<string, string> = { sale: 'Sold', restock: 'Added', adjust: 'Adjusted' }

  return (
    <div className="mt-6">
      {error ? (
        <p className="mb-4 border-l-2 border-[#9b2c2c] pl-3 text-[14px] text-ink" role="alert">
          {error}
        </p>
      ) : null}
      {notice && !error ? (
        <p className="mb-4 border-l-2 border-ink pl-3 text-[14px] text-ink" role="status">
          {notice}
        </p>
      ) : null}

      <div className="no-print flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <p className="text-[14px] font-light text-ink-soft">
          <span className="font-display text-3xl text-ink">{grandTotal}</span> pieces left in the run
          {soldOut.length ? (
            <span className="ml-2 text-[#9b2c2c]">
              · sold out: {soldOut.map(({ product, size }) => `${product.colour} ${size}`).join(', ')}
            </span>
          ) : null}
        </p>
        <Link to="/admin/cuts/book" className="text-[12px] text-ink-soft underline underline-offset-4 hover:text-ink">
          Print stock sheet
        </Link>
      </div>

      <LedgerFold title="Stock by size">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[40rem] border-collapse text-left">
            <thead>
              <tr className="border-b border-ink text-[10px] uppercase tracking-[0.22em] text-stone">
                <th className="py-2 pr-4 font-normal">Colour</th>
                {thobeSizes.map((size) => (
                  <th key={size} className="px-1 py-2 text-center font-normal">
                    {size}
                  </th>
                ))}
                <th className="py-2 pl-4 text-right font-normal">Total</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <tr key={product.id} id={`cut-${product.id}`} className="scroll-mt-24 border-b border-rule">
                  <th scope="row" className="py-3 pr-4 font-normal">
                    <span className="flex items-center gap-2.5">
                      <span
                        aria-hidden="true"
                        className="inline-block size-3.5 border border-rule"
                        style={{ backgroundColor: product.swatch }}
                      />
                      <span className="text-[15px] font-light">{product.colour}</span>
                    </span>
                  </th>
                  {thobeSizes.map((size) => {
                    const value = book[product.id]?.[size] ?? '0'
                    const count = left(product.id, size)
                    const key = `${product.id}-${size}`
                    return (
                      <td key={size} className="px-1 py-2">
                        <div
                          className={cn(
                            'mx-auto flex w-[6.5rem] items-center justify-between border px-1 transition-colors',
                            count <= 0
                              ? 'border-[#9b2c2c]/40 bg-[#9b2c2c]/[0.05]'
                              : count <= 2
                                ? 'border-[#7a5c2e]/40 bg-[#7a5c2e]/[0.06]'
                                : 'border-rule',
                            justSaved === key && 'border-ink',
                          )}
                        >
                          <button
                            type="button"
                            className="no-print size-7 text-[16px] text-stone transition-colors hover:text-ink disabled:opacity-30"
                            onClick={() => step(product.id, size, -1)}
                            disabled={count <= 0}
                            aria-label={`One fewer: ${productLineName(product)}, size ${size}`}
                          >
                            −
                          </button>
                          <input
                            type="number"
                            inputMode="numeric"
                            min={0}
                            max={999}
                            step={1}
                            value={value}
                            onChange={(event) => {
                              const next = event.target.value
                              setBook((current) => ({
                                ...current,
                                [product.id]: { ...current[product.id], [size]: next },
                              }))
                            }}
                            onBlur={() => void keepCut(product.id, size)}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter') (event.target as HTMLInputElement).blur()
                            }}
                            className="w-9 appearance-none bg-transparent py-1 text-center font-display text-xl outline-none [-moz-appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                            aria-label={`${productLineName(product)}, size ${size}`}
                          />
                          <button
                            type="button"
                            className="no-print size-7 text-[16px] text-stone transition-colors hover:text-ink"
                            onClick={() => step(product.id, size, 1)}
                            aria-label={`One more: ${productLineName(product)}, size ${size}`}
                          >
                            +
                          </button>
                        </div>
                        <p className="mt-0.5 h-3 text-center text-[10px] text-ink-soft" aria-live="polite">
                          {justSaved === key ? 'Saved ✓' : ''}
                        </p>
                      </td>
                    )
                  })}
                  <td className="py-3 pl-4 text-right font-display text-xl">{rowTotal(product.id)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="text-[13px] text-ink-soft">
                <th className="py-2 pr-4 text-[10px] font-normal uppercase tracking-[0.22em] text-stone">All</th>
                {thobeSizes.map((size) => (
                  <td key={size} className="px-1 py-2 text-center">
                    {sizeTotal(size)}
                  </td>
                ))}
                <td className="py-2 pl-4 text-right text-ink">{grandTotal}</td>
              </tr>
            </tfoot>
          </table>
        </div>
        <label className="no-print mt-6 block max-w-xl">
          <span className="text-[10px] uppercase tracking-[0.22em] text-stone">
            Note for the stock log (optional)
          </span>
          <input
            type="text"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            className="mt-1 block w-full border-0 border-b border-rule bg-transparent py-1.5 text-[14px] font-light text-ink outline-none transition-colors duration-300 placeholder:text-stone/70 focus:border-ink"
            placeholder="e.g. New batch arrived, or damaged piece removed"
          />
        </label>
        <p className="no-print mt-2 text-[12px] text-stone">
          Type a number and press Enter, or use − and +. Each change saves straight away and the shop
          updates.
        </p>
      </LedgerFold>

      <LedgerFold title="Stock history" defaultOpen={false}>
        {movements.length > 0 ? (
          <ul className="divide-y divide-rule border-y border-rule">
            {movements.map((row) => {
              const product = getProduct(row.productId)
              const name = product ? productLineName(product) : row.productId
              return (
                <li key={row.id} className="grid gap-1 py-3 text-[14px] font-light sm:grid-cols-[9rem_1fr_auto] sm:gap-4">
                  <p className="text-[12px] text-stone">{formatLedgerDate(row.createdAt)}</p>
                  <p>
                    {movementName[row.kind] ?? row.kind}: {name}, size {row.size}
                    {row.note ? <span className="text-ink-soft"> · {row.note}</span> : null}
                  </p>
                  <p className="sm:text-right">
                    {row.quantityDelta > 0 ? '+' : ''}
                    {row.quantityDelta} → {row.quantityAfter} left
                    {row.adminEmail ? (
                      <span className="block text-[12px] text-ink-soft">{row.adminEmail}</span>
                    ) : null}
                  </p>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="text-[14px] font-light text-ink-soft">No stock changes yet.</p>
        )}
      </LedgerFold>
    </div>
  )
}
