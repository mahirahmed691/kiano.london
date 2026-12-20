import type { WorkStage } from './work.js'

/**
 * The delivery promise: in stock in Manchester, sent within 2 working days of payment.
 * Keep in step with the customer copy (src/data/products.ts leadTime, terms.ts).
 */
export const promiseWorkingDays = 2

/**
 * England & Wales bank holidays (gov.uk). Extend each year; an unlisted holiday only
 * makes a due date one day early, never late.
 */
const bankHolidays = new Set([
  '2026-12-25',
  '2026-12-28',
  '2027-01-01',
  '2027-03-26',
  '2027-03-29',
  '2027-05-03',
  '2027-05-31',
  '2027-08-30',
  '2027-12-27',
  '2027-12-28',
])

const dayMs = 24 * 60 * 60 * 1000

/** YYYY-MM-DD of an instant, in London. */
export function londonDay(instant: Date) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(instant)
}

function isWorkingDay(ymd: string) {
  const weekday = new Date(`${ymd}T12:00:00Z`).getUTCDay()
  return weekday !== 0 && weekday !== 6 && !bankHolidays.has(ymd)
}

function nextDay(ymd: string) {
  return new Date(new Date(`${ymd}T12:00:00Z`).getTime() + dayMs).toISOString().slice(0, 10)
}

/** The London date by which an order paid at `paidAt` must be sent. */
export function dueDay(paidAt: Date, workingDays = promiseWorkingDays) {
  let day = londonDay(paidAt)
  let left = workingDays
  while (left > 0) {
    day = nextDay(day)
    if (isWorkingDay(day)) left -= 1
  }
  return day
}

/** Working days from today until `due`: 0 = due today, negative = late. */
export function workingDaysUntil(due: string, now = new Date()) {
  const today = londonDay(now)
  if (today === due) return 0
  const forward = today < due
  let day = forward ? today : due
  const end = forward ? due : today
  let count = 0
  while (day < end) {
    day = nextDay(day)
    if (isWorkingDay(day)) count += 1
  }
  return forward ? count : -count
}

export type Urgency = 'late' | 'soon' | 'ok'

export function urgencyOf(daysLeft: number): Urgency {
  if (daysLeft < 0) return 'late'
  if (daysLeft <= 2) return 'soon'
  return 'ok'
}

export function dueCopy(daysLeft: number) {
  if (daysLeft < -1) return `${-daysLeft} working days late`
  if (daysLeft === -1) return '1 working day late'
  if (daysLeft === 0) return 'Due today'
  if (daysLeft === 1) return 'Due tomorrow'
  return `Due in ${daysLeft} working days`
}

export function formatDay(ymd: string) {
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(`${ymd}T12:00:00Z`))
}

/** Plain names for the order stages (the stage ids stay as stored). */
export const stageName: Record<WorkStage, string> = {
  reserved: 'To make',
  cloth: 'Waiting on cloth',
  cutting: 'Being made',
  packed: 'Packed, to send',
  sent: 'Sent',
}
