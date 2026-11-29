import { useAuth, useUser } from '@clerk/react'
import { useEffect, useState } from 'react'
import { isAdminUser } from '@/lib/admin'

export type TodayOrder = {
  id: string
  stage: string
  amountPence: number
  createdAt: string
  invoiceNumber: string | null
  customerName: string
}

export type Today = {
  openOrders: TodayOrder[]
  takings: {
    todayPence: number
    todayOrders: number
    weekPence: number
    weekOrders: number
    monthPence: number
    monthOrders: number
  }
  lowStock: { productId: string; size: number; quantity: number }[]
  newMessages: number
}

/** Reads /api/admin?section=today. Refreshes every 2 minutes while the page is open. */
export function useToday() {
  const { getToken, isSignedIn } = useAuth()
  const { user } = useUser()
  const [today, setToday] = useState<Today | null>(null)
  const [error, setError] = useState('')
  const [readAt, setReadAt] = useState<Date | null>(null)

  useEffect(() => {
    if (!isSignedIn || !isAdminUser(user)) return
    let cancelled = false

    async function load() {
      try {
        const token = await getToken()
        const response = await fetch('/api/admin?section=today', {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        })
        const data = (await response.json()) as Today & { error?: string }
        if (cancelled) return
        if (!response.ok) {
          setError(data.error || 'Today could not be read.')
          return
        }
        setError('')
        setToday({
          openOrders: data.openOrders ?? [],
          takings: data.takings,
          lowStock: data.lowStock ?? [],
          newMessages: data.newMessages ?? 0,
        })
        setReadAt(new Date())
      } catch {
        if (!cancelled) setError('Today could not be read.')
      }
    }

    void load()
    const timer = window.setInterval(() => void load(), 120_000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [getToken, isSignedIn, user])

  return { today, error, readAt }
}
