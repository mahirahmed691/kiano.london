import { storedNamedFor } from './letters.js'

export const workStages = ['reserved', 'cloth', 'cutting', 'packed', 'sent'] as const

export type WorkStage = (typeof workStages)[number]

export function isWorkStage(value: string): value is WorkStage {
  return (workStages as readonly string[]).includes(value)
}

export const workCopy: Record<
  WorkStage,
  { label: string; line: string; memberTitle: string; memberBody: string }
> = {
  reserved: {
    label: 'Ordered',
    line: 'Order received.',
    memberTitle: 'Order confirmed',
    memberBody: 'We have your order. It is made for you and sent within 10 working days.',
  },
  // Made to order (Nov 2026): these read as making, not restocking.
  cloth: {
    label: 'Waiting on cloth',
    line: 'The cloth for your piece is on its way to the workshop.',
    memberTitle: 'Waiting on cloth',
    memberBody: 'The cloth for your piece is on its way to the workshop. We will write if this moves your date.',
  },
  cutting: {
    label: 'Being made',
    line: 'Your piece is being cut, sewn and pressed.',
    memberTitle: 'Your piece is being made',
    memberBody: 'Your piece is being cut, sewn and pressed, then packed to send.',
  },
  packed: {
    label: 'Packed',
    line: 'Bag, unscented tissue, a rigid box. A house card sits with it.',
    memberTitle: 'Your order is packed',
    memberBody: 'Garment bag, unscented tissue, a rigid box. A house card sits with the piece. No scent.',
  },
  sent: {
    label: 'Sent',
    line: 'On its way to you.',
    memberTitle: 'Your order has been sent',
    memberBody: 'Your order is on its way.',
  },
}

export function asWorkStage(value: string | null | undefined): WorkStage {
  if (value && isWorkStage(value)) return value
  return 'reserved'
}

export function asCarrier(value: string | null | undefined) {
  return (value ?? '').trim().replace(/\s+/g, ' ').slice(0, 40)
}

export function asTrackingCode(value: string | null | undefined) {
  const trimmed = (value ?? '').trim()
  if (/^https?:\/\//i.test(trimmed)) return ''
  return trimmed.slice(0, 80)
}

/**
 * A tracking page for the carriers that publish a link format (royalmail.com
 * "Linking to our website", checked Nov 2026). Others: paste the link by hand.
 */
export function trackingLinkFor(carrier: string, code: string) {
  const number = code.replace(/\s+/g, '')
  if (!number) return ''
  if (/royal\s*mail/i.test(carrier)) {
    return `https://www.royalmail.com/portal/rm/track?trackNumber=${encodeURIComponent(number)}`
  }
  if (/parcel\s*force/i.test(carrier)) {
    return `https://www.parcelforce.com/portal/pw/track?trackNumber=${encodeURIComponent(number)}`
  }
  return ''
}

export function asTrackingHref(value: string | null | undefined) {
  const trimmed = (value ?? '').trim()
  if (!trimmed) return ''
  try {
    const url = new URL(trimmed)
    if (url.protocol !== 'https:') return ''
    if (url.username || url.password) return ''
    return url.toString().slice(0, 300)
  } catch {
    return ''
  }
}

export function dispatchLine(carrier: string, tracking: string) {
  const how = asCarrier(carrier)
  const code = asTrackingCode(tracking)
  if (how && code) return `${how} · ${code}`
  if (how) return how
  if (code) return code
  return workCopy.sent.line
}

export function isFullyReturned(amountPence: number, refundedPence: number) {
  return refundedPence > 0 && refundedPence >= amountPence
}

export function isPartReturned(amountPence: number, refundedPence: number) {
  return refundedPence > 0 && refundedPence < amountPence
}

export function asWorkReason(value: unknown) {
  if (typeof value !== 'string') return ''
  return value.trim().slice(0, 400)
}

export function isWorkBackwards(before: WorkStage, next: WorkStage) {
  return workStages.indexOf(next) < workStages.indexOf(before)
}

function utcDay(iso: string) {
  const year = Number(iso.slice(0, 4))
  const month = Number(iso.slice(5, 7))
  const day = Number(iso.slice(8, 10))
  const date = new Date(Date.UTC(year, month - 1, day))
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null
  }
  return date
}

function mondayUtc(date: Date) {
  const next = new Date(date.getTime())
  const weekday = next.getUTCDay()
  const offset = weekday === 0 ? -6 : 1 - weekday
  next.setUTCDate(next.getUTCDate() + offset)
  return next.toISOString().slice(0, 10)
}

export function asNamedWeek(value: unknown) {
  const stored = storedNamedFor(typeof value === 'string' ? value : '')
  if (!stored) return ''
  const date = utcDay(stored)
  if (!date) return ''
  const monday = mondayUtc(date)
  const week = utcDay(monday)
  if (!week) return ''
  const now = new Date()
  const start = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 7)
  const end = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 548)
  if (week.getTime() < start || week.getTime() > end) return ''
  return monday
}

export function formatNamedWeek(iso: string) {
  const stored = storedNamedFor(iso)
  if (!stored) return ''
  const date = utcDay(stored)
  if (!date) return ''
  const monday = mondayUtc(date)
  const week = utcDay(monday)
  if (!week) return ''
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(week)
}
