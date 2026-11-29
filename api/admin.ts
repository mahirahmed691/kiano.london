import Stripe from 'stripe'
import { getProduct, productLineName, productPath, products, thobeSizes } from '../src/data/products.js'
import { instagramPlates } from '../src/data/instagram-plates.js'
import { vatMethodNote, splitVat } from '../src/lib/vat.js'
import { adminAllowlist, requireAdmin } from './_lib/admin.js'
import { withDb } from './_lib/db.js'
import { recordNotice } from './_lib/notices.js'
import { activeList, sendCampaign } from './_lib/list.js'
import {
  escapeHtml,
  orderAlertAddress,
  returnAgreedLetterHtml,
  returnAgreedLetterText,
  returnRefusedLetterHtml,
  returnRefusedLetterText,
  sendMail,
  housePath,
  visitNamedLetterHtml,
  visitNamedLetterText,
  visitRefusedLetterHtml,
  visitRefusedLetterText,
  waitRefusedLetterHtml,
  waitRefusedLetterText,
  packedLetterHtml,
  packedLetterText,
  sentLetterHtml,
  sentLetterText,
  workBackLetterHtml,
  cuttingLetterHtml,
  cuttingLetterText,
  workBackLetterText,
  workWeekLetterHtml,
  workWeekLetterText,
} from './_lib/mail.js'
import { ensureInvoiceForOrder, invoicePublicView, loadInvoice } from './_lib/invoice.js'
import { asLetterKind, asLetterReply, asLetterStatus, asNamedDay, formatNamedDay, isLetterStatus, storedNamedFor } from '../src/lib/letters.js'
import { asCarrier, asNamedWeek, asTrackingCode, asTrackingHref, asWorkReason, asWorkStage, dispatchLine, formatNamedWeek, isFullyReturned, isWorkBackwards, isWorkStage, trackingLinkFor, workCopy } from '../src/lib/work.js'
import { writeWhenSizeReturns } from './_lib/wait.js'
import { cronAuthorized } from './_lib/week-plate.js'
import { dueDay, formatDay, londonDay, stageName, workingDaysUntil } from '../src/lib/admin-today.js'
import { formatGbpExact } from '../src/lib/money.js'

type Method = 'GET' | 'POST'
type Section =
  | 'summary'
  | 'codes'
  | 'refund'
  | 'history'
  | 'note'
  | 'health'
  | 'today'
  | 'inventory'
  | 'competitors'
  | 'prices'
  | 'accounts'
  | 'orders'
  | 'invoices'
  | 'diary'
  | 'members'
  | 'list'
  | 'work'
  | 'figures'
  | 'plates'
  | 'campaigns'

const sections = new Set<Section>([
  'summary',
  'codes',
  'refund',
  'history',
  'note',
  'health',
  'today',
  'inventory',
  'competitors',
  'prices',
  'accounts',
  'orders',
  'invoices',
  'diary',
  'members',
  'list',
  'work',
  'figures',
  'plates',
  'campaigns',
])

const allowedSizes = new Set<number>(thobeSizes)
const maxQuantity = 999
const maxName = 80
const maxUrl = 300
const maxNotes = 2000
const maxPence = 999_999

type NoteRow = {
  id: number
  name: string
  url: string
  notes: string
  price_low_pence: number | null
  price_high_pence: number | null
  created_at: string
}

function sectionOf(request: Request): Section | null {
  const url = new URL(request.url)
  const section = url.searchParams.get('section')
  if (section && sections.has(section as Section)) return section as Section
  const path = url.pathname.replace(/\/$/, '')
  if (path.endsWith('/admin-inventory')) return 'inventory'
  if (path.endsWith('/admin-competitors')) return 'competitors'
  if (path.endsWith('/admin-summary') || path.endsWith('/admin')) return 'summary'
  return null
}

function asIso(value: string | Date) {
  return value instanceof Date ? value.toISOString() : String(value)
}

function asCount(rows: { n?: string | number | bigint }[]) {
  const value = rows[0]?.n
  if (typeof value === 'bigint') return Number(value)
  if (typeof value === 'number') return value
  if (typeof value === 'string') return Number(value) || 0
  return 0
}

function asText(value: unknown, max: number) {
  if (typeof value !== 'string') return ''
  return value.trim().slice(0, max)
}

function asEmailQuery(value: unknown) {
  const email = asText(value, 254).toLowerCase()
  if (!email.includes('@') || email.includes(' ')) return ''
  return email
}

function asShipping(value: unknown) {
  if (!value) return null
  const parsed =
    typeof value === 'string'
      ? (() => {
          try {
            return JSON.parse(value) as Record<string, unknown>
          } catch {
            return null
          }
        })()
      : typeof value === 'object'
        ? (value as Record<string, unknown>)
        : null
  if (!parsed) return null
  const field = (key: string) => {
    const next = parsed[key]
    return typeof next === 'string' && next.trim() ? next.trim() : null
  }
  return {
    name: field('name'),
    line1: field('line1'),
    line2: field('line2'),
    city: field('city'),
    region: field('region'),
    postalCode: field('postalCode') ?? field('postal_code'),
    country: field('country'),
  }
}

function appointmentPublic(row: {
  id: number
  name: string
  email: string
  telephone: string | null
  product_id: string | null
  size: number | null
  note: string | null
  kind: string | null
  reference: string | null
  status: string | null
  named_for: string | Date | null
  reply: string | null
  created_at: string | Date
}) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    telephone: row.telephone ?? '',
    productId: row.product_id ?? '',
    size: row.size,
    note: row.note ?? '',
    kind: asLetterKind(row.kind),
    reference: row.reference ?? '',
    status: asLetterStatus(row.status),
    namedFor: storedNamedFor(row.named_for),
    reply: row.reply ?? '',
    createdAt: asIso(row.created_at),
  }
}

function asPence(value: unknown) {
  if (value === '' || value === undefined || value === null) return null
  const amount = typeof value === 'number' ? value : Number(value)
  if (!Number.isInteger(amount) || amount < 0 || amount > maxPence) return undefined
  return amount
}

function parseHttpUrl(raw: string) {
  if (!raw) return ''
  try {
    const url = new URL(raw)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return url.toString().slice(0, maxUrl)
  } catch {
    return null
  }
}

function asNote(row: NoteRow) {
  return {
    id: row.id,
    name: row.name,
    url: row.url,
    notes: row.notes,
    priceLowPence: row.price_low_pence,
    priceHighPence: row.price_high_pence,
    createdAt: row.created_at,
  }
}

/**
 * The Today page: what needs doing. Read only.
 * Due dates are worked out in the browser (src/lib/admin-today.ts) from createdAt,
 * so the 10-working-day promise lives in one place.
 */
/**
 * Pieces on sale: what stock counts mean. Leaves out the £1 till proof and rows left in
 * `inventory` for retired pieces (ghabar, hadid, hajar, layl, raml), which the shop no
 * longer reads but which were inflating "places left" (161 against 52 on sale, Nov 2026).
 */
const onSaleIds = products.filter((product) => !product.proof).map((product) => product.id)

async function getToday(): Promise<Response> {
  try {
    const sql = await withDb()
    const openRows = (await sql`
      SELECT o.id, COALESCE(o.stage, 'reserved') AS stage, o.amount_pence, o.created_at,
             i.number AS invoice_number, i.customer_name
      FROM orders o
      LEFT JOIN invoices i ON i.order_id = o.id
      WHERE o.status = 'paid'
        AND COALESCE(o.stage, 'reserved') <> 'sent'
        AND o.refunded_pence < o.amount_pence
      ORDER BY o.created_at ASC
      LIMIT 200
    `) as {
      id: string
      stage: string
      amount_pence: number
      created_at: string | Date
      invoice_number: string | null
      customer_name: string | null
    }[]
    const takings = (await sql`
      WITH bounds AS (
        SELECT (date_trunc('day', now() AT TIME ZONE 'Europe/London') AT TIME ZONE 'Europe/London') AS today
      )
      SELECT
        COALESCE(SUM(GREATEST(0, amount_pence - refunded_pence)) FILTER (WHERE created_at >= (SELECT today FROM bounds)), 0)::int AS today_pence,
        COUNT(*) FILTER (WHERE created_at >= (SELECT today FROM bounds))::int AS today_orders,
        COALESCE(SUM(GREATEST(0, amount_pence - refunded_pence)) FILTER (WHERE created_at >= (SELECT today FROM bounds) - interval '6 days'), 0)::int AS week_pence,
        COUNT(*) FILTER (WHERE created_at >= (SELECT today FROM bounds) - interval '6 days')::int AS week_orders,
        COALESCE(SUM(GREATEST(0, amount_pence - refunded_pence)) FILTER (WHERE created_at >= (SELECT today FROM bounds) - interval '29 days'), 0)::int AS month_pence,
        COUNT(*) FILTER (WHERE created_at >= (SELECT today FROM bounds) - interval '29 days')::int AS month_orders
      FROM orders
      WHERE status = 'paid' AND refunded_pence < amount_pence
    `) as {
      today_pence: number
      today_orders: number
      week_pence: number
      week_orders: number
      month_pence: number
      month_orders: number
    }[]
    const lowRows = (await sql`
      SELECT product_id, size, quantity
      FROM inventory
      WHERE quantity <= 3 AND product_id = ANY(${onSaleIds}::text[])
      ORDER BY quantity ASC, product_id, size
    `) as { product_id: string; size: number; quantity: number }[]
    const newMessages = asCount(
      (await sql`SELECT COUNT(*)::int AS n FROM appointments WHERE status = 'new'`) as {
        n: number
      }[],
    )
    const t = takings[0]
    return Response.json({
      openOrders: openRows.map((row) => ({
        id: row.id,
        stage: row.stage,
        amountPence: row.amount_pence,
        createdAt: asIso(row.created_at),
        invoiceNumber: row.invoice_number,
        customerName: row.customer_name ?? '',
      })),
      takings: {
        todayPence: t?.today_pence ?? 0,
        todayOrders: t?.today_orders ?? 0,
        weekPence: t?.week_pence ?? 0,
        weekOrders: t?.week_orders ?? 0,
        monthPence: t?.month_pence ?? 0,
        monthOrders: t?.month_orders ?? 0,
      },
      lowStock: lowRows.map((row) => ({
        productId: row.product_id,
        size: row.size,
        quantity: row.quantity,
      })),
      newMessages,
    })
  } catch (caught) {
    console.error(caught)
    return Response.json({ error: 'Today could not be read.' }, { status: 503 })
  }
}

type HealthCheck = {
  area: string
  name: string
  status: 'ok' | 'warn' | 'missing'
  detail: string
  fix?: string
}

/**
 * Setup check for the admin. Reports whether each setting is present, never its value,
 * except values that are already public (sender address, site URL, Stripe mode).
 */
async function getHealth(): Promise<Response> {
  const env = (name: string) => Boolean(process.env[name]?.trim())
  const checks: HealthCheck[] = []
  const add = (check: HealthCheck) => checks.push(check)
  const vercelEnv = 'Add it in Vercel → Project → Settings → Environment Variables (Production), then redeploy.'

  const stripeKey = process.env.STRIPE_SECRET_KEY?.trim() ?? ''
  add({
    area: 'Payments',
    name: 'Stripe secret key',
    status: !stripeKey ? 'missing' : stripeKey.startsWith('sk_live_') || stripeKey.startsWith('rk_live_') ? 'ok' : 'warn',
    detail: !stripeKey
      ? 'Checkout cannot start without it.'
      : stripeKey.includes('_live_')
        ? 'Live mode: real payments are taken.'
        : 'Test mode: no real money is taken. Switch to the live key before launch.',
    fix: !stripeKey || !stripeKey.includes('_live_') ? `Set STRIPE_SECRET_KEY to the live key. ${vercelEnv}` : undefined,
  })
  add({
    area: 'Payments',
    name: 'Stripe webhook secret',
    status: env('STRIPE_WEBHOOK_SECRET') ? 'ok' : 'missing',
    detail: 'Without it, paid orders are not recorded, stock is not taken and no emails go out.',
    fix: env('STRIPE_WEBHOOK_SECRET') ? undefined : `Set STRIPE_WEBHOOK_SECRET from Stripe → Developers → Webhooks. ${vercelEnv}`,
  })

  let dbOk = false
  let lastOrder = ''
  try {
    const sql = await withDb()
    const rows = (await sql`SELECT MAX(created_at) AS last FROM orders WHERE status = 'paid'`) as {
      last: string | Date | null
    }[]
    dbOk = true
    lastOrder = rows[0]?.last ? asIso(rows[0].last) : ''
  } catch (caught) {
    console.error(caught)
  }
  add({
    area: 'Data',
    name: 'Database',
    status: dbOk ? 'ok' : 'missing',
    detail: dbOk ? 'Connected.' : 'Could not connect. Orders, stock and messages cannot be saved.',
    fix: dbOk ? undefined : `Check DATABASE_URL (Neon). ${vercelEnv}`,
  })
  add({
    area: 'Data',
    name: 'Last paid order recorded',
    status: 'ok',
    detail: lastOrder
      ? `${new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/London' }).format(new Date(lastOrder))}. If a recent payment in Stripe is missing here, the webhook is not reaching the site.`
      : 'None yet. After the first real order, check it appears on Orders within a minute.',
  })

  const from = process.env.MAIL_FROM?.trim() || ''
  add({
    area: 'Email',
    name: 'Email sending (Resend)',
    status: env('RESEND_API_KEY') ? 'ok' : 'missing',
    detail: env('RESEND_API_KEY')
      ? `Sending as ${from || 'Kiano London <orders@prolificdigitaltech.co.uk>'}.`
      : 'No emails are sent: no order confirmations, tracking or alerts.',
    fix: env('RESEND_API_KEY') ? undefined : `Set RESEND_API_KEY. ${vercelEnv}`,
  })
  add({
    area: 'Email',
    name: 'Where alerts go',
    status: 'ok',
    detail: `New orders, messages and the Monday summary go to ${orderAlertAddress()}.`,
    fix: env('ORDER_ALERT_EMAIL') ? undefined : 'To use another inbox, set ORDER_ALERT_EMAIL.',
  })

  add({
    area: 'Security',
    name: 'Scheduled jobs locked',
    status: env('CRON_SECRET') ? 'ok' : 'warn',
    detail: env('CRON_SECRET')
      ? 'Only Vercel can run the Monday newsletter and summary.'
      : 'Anyone could trigger the Monday newsletter early (once a week at most).',
    fix: env('CRON_SECRET') ? undefined : `Set CRON_SECRET to a long random string. ${vercelEnv}`,
  })
  add({
    area: 'Security',
    name: 'Admin accounts',
    status: adminAllowlist().length ? 'ok' : 'warn',
    detail: `${adminAllowlist().length} admin ${adminAllowlist().length === 1 ? 'email' : 'emails'} allowed.`,
  })
  add({
    area: 'Security',
    name: 'Sign-in (Clerk)',
    status: env('CLERK_SECRET_KEY') ? 'ok' : 'missing',
    detail: env('CLERK_SECRET_KEY') ? 'Configured.' : 'Customers cannot sign in and the admin cannot be opened.',
  })
  add({
    area: 'Security',
    name: 'Account sync (Clerk webhook)',
    status: env('CLERK_WEBHOOK_SIGNING_SECRET') ? 'ok' : 'warn',
    detail: env('CLERK_WEBHOOK_SIGNING_SECRET')
      ? 'New accounts are recorded.'
      : 'New accounts may not appear in Customers.',
    fix: env('CLERK_WEBHOOK_SIGNING_SECRET') ? undefined : `Set CLERK_WEBHOOK_SIGNING_SECRET from Clerk → Webhooks. ${vercelEnv}`,
  })
  if (env('TILL_PROOF_OPEN')) {
    add({
      area: 'Security',
      name: 'Old £1 test setting',
      status: 'warn',
      detail: 'TILL_PROOF_OPEN is still set. The test product is gone, so it does nothing.',
      fix: 'Remove TILL_PROOF_OPEN (and VITE_TILL_PROOF_OPEN) from Vercel.',
    })
  }

  return Response.json({ checks, checkedAt: new Date().toISOString() })
}

type TodayJson = {
  openOrders: {
    id: string
    stage: string
    amountPence: number
    createdAt: string
    invoiceNumber: string | null
    customerName: string
  }[]
  takings: { weekPence: number; weekOrders: number; monthPence: number; monthOrders: number }
  lowStock: { productId: string; size: number; quantity: number }[]
  newMessages: number
}

/** The week ahead, by email. Built from the same figures as the Today page. */
async function sendDigest(): Promise<Response> {
  try {
    const todayResponse = await getToday()
    if (!todayResponse.ok) return Response.json({ error: 'The summary could not be built.' }, { status: 503 })
    const today = (await todayResponse.json()) as TodayJson
    const open = today.openOrders
      .map((order) => {
        const due = dueDay(new Date(order.createdAt))
        return { ...order, due, left: workingDaysUntil(due) }
      })
      .sort((a, b) => a.left - b.left)
    const late = open.filter((order) => order.left < 0)
    const soon = open.filter((order) => order.left >= 0 && order.left <= 2)
    const packed = open.filter((order) => order.stage === 'packed')
    const orderLine = (order: (typeof open)[number]) =>
      `${order.invoiceNumber ? `#${order.invoiceNumber} ` : ''}${order.customerName || 'Customer'} · ${
        stageName[asWorkStage(order.stage)]
      } · send by ${formatDay(order.due)}`
    const stockLine = (row: TodayJson['lowStock'][number]) => {
      const piece = getProduct(row.productId)
      return `${piece ? productLineName(piece) : row.productId}, size ${row.size}: ${
        row.quantity <= 0 ? 'sold out' : `${row.quantity} left`
      }`
    }

    const sections: { title: string; lines: string[] }[] = [
      {
        title: 'Needs doing',
        lines: [
          late.length ? `${late.length} late (past the 10-day promise)` : 'Nothing late',
          `${soon.length} due in the next 2 working days`,
          `${packed.length} packed, waiting to be sent`,
          `${open.length} open in total`,
          `${today.newMessages} new ${today.newMessages === 1 ? 'message' : 'messages'}`,
        ],
      },
      ...(late.length ? [{ title: 'Late', lines: late.map(orderLine) }] : []),
      ...(soon.length ? [{ title: 'Due soon', lines: soon.map(orderLine) }] : []),
      {
        title: 'Takings',
        lines: [
          `Last 7 days: ${formatGbpExact(today.takings.weekPence)} from ${today.takings.weekOrders} ${today.takings.weekOrders === 1 ? 'order' : 'orders'}`,
          `Last 30 days: ${formatGbpExact(today.takings.monthPence)} from ${today.takings.monthOrders} ${today.takings.monthOrders === 1 ? 'order' : 'orders'}`,
        ],
      },
      ...(today.lowStock.length ? [{ title: 'Stock running low', lines: today.lowStock.map(stockLine) }] : []),
    ]
    const adminUrl = housePath('/admin')
    const subject = `Week ahead · ${late.length ? `${late.length} late · ` : ''}${open.length} open ${
      open.length === 1 ? 'order' : 'orders'
    } · ${formatGbpExact(today.takings.weekPence)} last week`
    const text = [
      ...sections.map((section) => [section.title, ...section.lines.map((line) => `· ${line}`)].join('\n')),
      `Open the admin: ${adminUrl}`,
    ].join('\n\n')
    const html = `<div style="font-family:Georgia,serif;font-size:15px;line-height:1.6;color:#1B1714;">${sections
      .map(
        (section) =>
          `<p style="margin:0 0 4px;font-size:11px;letter-spacing:.2em;text-transform:uppercase;color:#8a8170;">${escapeHtml(
            section.title,
          )}</p><ul style="margin:0 0 18px;padding:0 0 0 18px;">${section.lines
            .map((line) => `<li>${escapeHtml(line)}</li>`)
            .join('')}</ul>`,
      )
      .join('')}<p style="margin:0;"><a href="${escapeHtml(adminUrl)}" style="color:#1B1714;">Open the admin</a></p></div>`

    await sendMail({
      to: orderAlertAddress(),
      subject,
      text,
      html,
      idempotencyKey: `digest/${londonDay(new Date())}`,
    })
    return Response.json({ ok: true, open: open.length, late: late.length })
  } catch (caught) {
    console.error(caught)
    return Response.json({ error: 'The summary could not be sent.' }, { status: 503 })
  }
}

async function getSummary(): Promise<Response> {
  try {
    const sql = await withDb()

    const members = asCount(
      (await sql`SELECT COUNT(*)::int AS n FROM members`) as { n: number }[],
    )
    const orders = asCount(
      (await sql`SELECT COUNT(*)::int AS n FROM orders WHERE status = 'paid'`) as { n: number }[],
    )
    const reservedPence = asCount(
      (await sql`
        SELECT COALESCE(SUM(GREATEST(0, amount_pence - refunded_pence)), 0)::int AS n
        FROM orders
        WHERE status = 'paid'
      `) as { n: number }[],
    )
    const listConfirmed = asCount(
      (await sql`SELECT COUNT(*)::int AS n FROM subscribers WHERE confirmed = true`) as {
        n: number
      }[],
    )
    const listHeld = asCount(
      (await sql`SELECT COUNT(*)::int AS n FROM subscribers WHERE confirmed = false`) as {
        n: number
      }[],
    )
    const cutsRemaining = asCount(
      (await sql`SELECT COALESCE(SUM(quantity), 0)::int AS n FROM inventory WHERE product_id = ANY(${onSaleIds}::text[])`) as { n: number }[],
    )
    const sizesHeld = asCount(
      (await sql`SELECT COUNT(*)::int AS n FROM inventory WHERE quantity <= 0 AND product_id = ANY(${onSaleIds}::text[])`) as { n: number }[],
    )
    const appointmentCount = asCount(
      (await sql`SELECT COUNT(*)::int AS n FROM appointments`) as { n: number }[],
    )
    const newLetters = asCount(
      (await sql`SELECT COUNT(*)::int AS n FROM appointments WHERE status = 'new'`) as {
        n: number
      }[],
    )
    const workReserved = asCount(
      (await sql`
        SELECT COUNT(*)::int AS n FROM orders
        WHERE status = 'paid' AND stage = 'reserved' AND refunded_pence < amount_pence
      `) as { n: number }[],
    )
    const workCloth = asCount(
      (await sql`
        SELECT COUNT(*)::int AS n FROM orders
        WHERE status = 'paid' AND stage = 'cloth' AND refunded_pence < amount_pence
      `) as { n: number }[],
    )
    const workCutting = asCount(
      (await sql`
        SELECT COUNT(*)::int AS n FROM orders
        WHERE status = 'paid' AND stage = 'cutting' AND refunded_pence < amount_pence
      `) as { n: number }[],
    )
    const workPacked = asCount(
      (await sql`
        SELECT COUNT(*)::int AS n FROM orders
        WHERE status = 'paid' AND stage = 'packed' AND refunded_pence < amount_pence
      `) as { n: number }[],
    )
    const workSent = asCount(
      (await sql`
        SELECT COUNT(*)::int AS n FROM orders
        WHERE status = 'paid' AND stage = 'sent' AND refunded_pence < amount_pence
      `) as { n: number }[],
    )
    const heldCutRows = (await sql`
      SELECT product_id, size
      FROM inventory
      WHERE quantity <= 0 AND product_id = ANY(${onSaleIds}::text[])
      ORDER BY product_id, size
    `) as { product_id: string; size: number }[]
    const appointmentRows = (await sql`
      SELECT id, name, email, telephone, product_id, size, note, status, kind, reference,
             named_for, reply, created_at
      FROM appointments
      WHERE status = 'new'
      ORDER BY created_at DESC
      LIMIT 12
    `) as {
      id: number
      name: string
      email: string
      telephone: string | null
      product_id: string | null
      size: number | null
      note: string | null
      status: string | null
      kind: string | null
      reference: string | null
      named_for: string | Date | null
      reply: string | null
      created_at: string | Date
    }[]

    return Response.json({
      members,
      orders,
      reservedPence,
      listConfirmed,
      listHeld,
      cutsRemaining,
      sizesHeld,
      appointmentCount,
      newLetters,
      workReserved,
      workCloth,
      workCutting,
      workPacked,
      workSent,
      heldCuts: heldCutRows.map((row) => ({
        productId: row.product_id,
        size: row.size,
      })),
      appointments: appointmentRows.map(appointmentPublic),
    })
  } catch (caught) {
    console.error(caught)
    return Response.json({ error: 'The ledger could not be read.' }, { status: 503 })
  }
}

function utcMonthStart(monthsAgo = 0) {
  const date = new Date()
  date.setUTCDate(1)
  date.setUTCHours(0, 0, 0, 0)
  date.setUTCMonth(date.getUTCMonth() - monthsAgo)
  return date.toISOString()
}

function utcMonday(weeksAgo = 0) {
  const now = new Date()
  const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
  const weekday = date.getUTCDay()
  const offset = weekday === 0 ? -6 : 1 - weekday
  date.setUTCDate(date.getUTCDate() + offset - weeksAgo * 7)
  return date.toISOString().slice(0, 10)
}

function asPeriod(row: {
  billed?: number
  returned?: number
  held?: number
  count?: number
}) {
  const billedPence = Number(row.billed) || 0
  const returnedPence = Number(row.returned) || 0
  const heldPence = Number(row.held) || 0
  const count = Number(row.count) || 0
  return {
    billedPence,
    returnedPence,
    heldPence,
    count,
    ...splitVat(heldPence),
  }
}

async function getFigures(): Promise<Response> {
  try {
    const sql = await withDb()
    const thisMonth = utcMonthStart(0)
    const lastMonth = utcMonthStart(1)
    const weekFrom = `${utcMonday(11)}T00:00:00.000Z`

    const totals = (
      (await sql`
        SELECT
          COALESCE(SUM(amount_pence), 0)::int AS billed,
          COALESCE(SUM(refunded_pence), 0)::int AS returned,
          COALESCE(SUM(GREATEST(0, amount_pence - refunded_pence)), 0)::int AS held,
          COUNT(*)::int AS count,
          COALESCE(SUM(GREATEST(0, amount_pence - refunded_pence))
            FILTER (WHERE created_at >= ${thisMonth}::timestamptz), 0)::int AS month_held,
          COALESCE(SUM(amount_pence)
            FILTER (WHERE created_at >= ${thisMonth}::timestamptz), 0)::int AS month_billed,
          COALESCE(SUM(refunded_pence)
            FILTER (WHERE created_at >= ${thisMonth}::timestamptz), 0)::int AS month_returned,
          COUNT(*) FILTER (WHERE created_at >= ${thisMonth}::timestamptz)::int AS month_count,
          COALESCE(SUM(GREATEST(0, amount_pence - refunded_pence))
            FILTER (
              WHERE created_at >= ${lastMonth}::timestamptz
                AND created_at < ${thisMonth}::timestamptz
            ), 0)::int AS last_held,
          COALESCE(SUM(amount_pence)
            FILTER (
              WHERE created_at >= ${lastMonth}::timestamptz
                AND created_at < ${thisMonth}::timestamptz
            ), 0)::int AS last_billed,
          COALESCE(SUM(refunded_pence)
            FILTER (
              WHERE created_at >= ${lastMonth}::timestamptz
                AND created_at < ${thisMonth}::timestamptz
            ), 0)::int AS last_returned,
          COUNT(*) FILTER (
            WHERE created_at >= ${lastMonth}::timestamptz
              AND created_at < ${thisMonth}::timestamptz
          )::int AS last_count,
          COALESCE(SUM(GREATEST(0, amount_pence - refunded_pence))
            FILTER (WHERE refunded_pence < amount_pence AND stage <> 'sent'), 0)::int AS open_held,
          COUNT(*) FILTER (WHERE refunded_pence < amount_pence AND stage <> 'sent')::int AS open_count
        FROM orders
        WHERE status = 'paid'
      `) as {
        billed: number
        returned: number
        held: number
        count: number
        month_held: number
        month_billed: number
        month_returned: number
        month_count: number
        last_held: number
        last_billed: number
        last_returned: number
        last_count: number
        open_held: number
        open_count: number
      }[]
    )[0]

    const weekRows = (await sql`
      SELECT to_char(date_trunc('week', created_at AT TIME ZONE 'UTC'), 'YYYY-MM-DD') AS week,
             COUNT(*)::int AS n,
             COALESCE(SUM(GREATEST(0, amount_pence - refunded_pence)), 0)::int AS held
      FROM orders
      WHERE status = 'paid' AND created_at >= ${weekFrom}::timestamptz
      GROUP BY 1
      ORDER BY 1
    `) as { week: string; n: number; held: number }[]

    const weekByDay = new Map(weekRows.map((row) => [String(row.week).slice(0, 10), row]))
    const weeks = Array.from({ length: 12 }, (_, index) => {
      const week = utcMonday(11 - index)
      const row = weekByDay.get(week)
      return {
        week,
        count: Number(row?.n) || 0,
        heldPence: Number(row?.held) || 0,
      }
    })

    const pieces = (await sql`
      SELECT l.product_id, COALESCE(SUM(l.quantity), 0)::int AS units,
             COALESCE(SUM(l.amount_pence), 0)::int AS pence
      FROM order_lines l
      INNER JOIN orders o ON o.id = l.order_id
      WHERE o.status = 'paid'
      GROUP BY l.product_id
      ORDER BY pence DESC
    `) as { product_id: string; units: number; pence: number }[]

    const sizes = (await sql`
      SELECT l.size, COALESCE(SUM(l.quantity), 0)::int AS units
      FROM order_lines l
      INNER JOIN orders o ON o.id = l.order_id
      WHERE o.status = 'paid'
      GROUP BY l.size
      ORDER BY l.size
    `) as { size: number; units: number }[]

    const countries = (await sql`
      SELECT COALESCE(NULLIF(o.shipping->>'country', ''), '') AS country,
             COUNT(*)::int AS n,
             COALESCE(SUM(GREATEST(0, o.amount_pence - o.refunded_pence)), 0)::int AS held
      FROM orders o
      WHERE o.status = 'paid'
      GROUP BY 1
      ORDER BY held DESC, n DESC
    `) as { country: string; n: number; held: number }[]

    const pipeline = (await sql`
      SELECT stage,
             COUNT(*)::int AS n,
             COALESCE(SUM(GREATEST(0, amount_pence - refunded_pence)), 0)::int AS held
      FROM orders
      WHERE status = 'paid' AND refunded_pence < amount_pence
      GROUP BY stage
    `) as { stage: string; n: number; held: number }[]

    const buyers = (
      (await sql`
        SELECT COUNT(*)::int AS buyers,
               COUNT(*) FILTER (WHERE n > 1)::int AS returning
        FROM (
          SELECT COUNT(*) AS n
          FROM orders
          WHERE status = 'paid'
          GROUP BY lower(email)
        ) t
      `) as { buyers: number; returning: number }[]
    )[0]

    return Response.json({
      month: asPeriod({
        billed: totals?.month_billed,
        returned: totals?.month_returned,
        held: totals?.month_held,
        count: totals?.month_count,
      }),
      lastMonth: asPeriod({
        billed: totals?.last_billed,
        returned: totals?.last_returned,
        held: totals?.last_held,
        count: totals?.last_count,
      }),
      allTime: asPeriod({
        billed: totals?.billed,
        returned: totals?.returned,
        held: totals?.held,
        count: totals?.count,
      }),
      openHeldPence: Number(totals?.open_held) || 0,
      openCount: Number(totals?.open_count) || 0,
      buyers: Number(buyers?.buyers) || 0,
      returning: Number(buyers?.returning) || 0,
      weeks,
      pieces: pieces.map((row) => ({
        productId: row.product_id,
        units: Number(row.units) || 0,
        pence: Number(row.pence) || 0,
      })),
      sizes: sizes.map((row) => ({
        size: Number(row.size) || 0,
        units: Number(row.units) || 0,
      })),
      countries: countries.map((row) => ({
        country: row.country ?? '',
        count: Number(row.n) || 0,
        heldPence: Number(row.held) || 0,
      })),
      pipeline: pipeline.map((row) => ({
        stage: asWorkStage(row.stage),
        count: Number(row.n) || 0,
        heldPence: Number(row.held) || 0,
      })),
    })
  } catch (caught) {
    console.error(caught)
    return Response.json({ error: 'The figures could not be read.' }, { status: 503 })
  }
}

async function getInventory(): Promise<Response> {
  try {
    const sql = await withDb()
    const rows = (await sql`
      SELECT product_id, size, quantity
      FROM inventory
      ORDER BY product_id, size
    `) as { product_id: string; size: number; quantity: number }[]

    const movements = (await sql`
      SELECT id, product_id, size, kind, quantity_delta, quantity_after, note, admin_email, order_id, created_at
      FROM stock_movements
      ORDER BY created_at DESC, id DESC
      LIMIT 40
    `) as {
      id: number
      product_id: string
      size: number
      kind: string
      quantity_delta: number
      quantity_after: number
      note: string
      admin_email: string
      order_id: string | null
      created_at: string | Date
    }[]

    return Response.json({
      cuts: rows.map((row) => ({
        productId: row.product_id,
        size: row.size,
        quantity: row.quantity,
      })),
      movements: movements.map((row) => ({
        id: row.id,
        productId: row.product_id,
        size: row.size,
        kind: row.kind,
        quantityDelta: row.quantity_delta,
        quantityAfter: row.quantity_after,
        note: row.note,
        adminEmail: row.admin_email,
        orderId: row.order_id ?? '',
        createdAt: asIso(row.created_at),
      })),
    })
  } catch (caught) {
    console.error(caught)
    return Response.json({ error: 'The atelier could not read remaining cuts.' }, { status: 503 })
  }
}

async function postInventory(request: Request, email: string): Promise<Response> {
  let body: { productId?: unknown; size?: unknown; quantity?: unknown; note?: unknown }
  try {
    body = (await request.json()) as typeof body
  } catch {
    return Response.json({ error: 'The cut could not be read.' }, { status: 400 })
  }

  const productId = typeof body.productId === 'string' ? body.productId : ''
  if (!getProduct(productId)) {
    return Response.json({ error: 'This piece is not in the collection.' }, { status: 404 })
  }

  const size = Number(body.size)
  if (!allowedSizes.has(size)) {
    return Response.json({ error: 'That size is not cut.' }, { status: 400 })
  }

  const requested = Number(body.quantity)
  if (!Number.isInteger(requested) || requested > maxQuantity) {
    return Response.json({ error: 'A whole number of remaining cuts is needed.' }, { status: 400 })
  }

  const note = asText(body.note, 400)
  if (requested < 0 && !note) {
    return Response.json(
      { error: 'A note is needed to take a cut below none.' },
      { status: 400 },
    )
  }

  const quantity = Math.max(0, requested)
  const kind = requested < 0 ? 'adjust' : undefined

  try {
    const sql = await withDb()
    const current = (await sql`
      SELECT quantity FROM inventory
      WHERE product_id = ${productId} AND size = ${size}
    `) as { quantity: number }[]
    const before = current[0]?.quantity
    if (before == null) {
      return Response.json({ error: 'This cut is not on the line.' }, { status: 404 })
    }

    const updated = (await sql`
      UPDATE inventory
      SET quantity = ${quantity}
      WHERE product_id = ${productId} AND size = ${size}
      RETURNING product_id, size, quantity
    `) as { product_id: string; size: number; quantity: number }[]

    const row = updated[0]
    if (!row) {
      return Response.json({ error: 'This cut is not on the line.' }, { status: 404 })
    }

    const delta = row.quantity - before
    if (delta !== 0) {
      const movementKind = kind ?? (delta > 0 ? 'restock' : 'adjust')
      await sql`
        INSERT INTO stock_movements (
          product_id, size, kind, quantity_delta, quantity_after, note, admin_email
        )
        VALUES (
          ${productId},
          ${size},
          ${movementKind},
          ${delta},
          ${row.quantity},
          ${note},
          ${email}
        )
      `
      const piece = getProduct(productId)
      const cutName = piece ? productLineName(piece) : productId
      if (before > 0 && row.quantity <= 0) {
        await recordNotice({
          audience: 'admin',
          kind: 'cut',
          title: 'Size sold out',
          body: `${cutName}, size ${size} is now sold out.`,
          href: '/admin/cuts',
          productIds: [productId],
        })
      } else if (before <= 0 && row.quantity > 0) {
        await recordNotice({
          audience: 'admin',
          kind: 'cut',
          title: 'Size back in stock',
          body: `${cutName}, size ${size} · ${row.quantity} remaining.`,
          href: '/admin/cuts',
          productIds: [productId],
        })
        await writeWhenSizeReturns(sql, productId, size)
      }
    }

    return Response.json({
      ok: true,
      cut: { productId: row.product_id, size: row.size, quantity: row.quantity },
    })
  } catch (caught) {
    console.error(caught)
    return Response.json({ error: 'The atelier could not set remaining cuts.' }, { status: 503 })
  }
}

async function getCompetitors(): Promise<Response> {
  try {
    const sql = await withDb()
    const rows = (await sql`
      SELECT id, name, url, notes, price_low_pence, price_high_pence, created_at
      FROM competitor_notes
      ORDER BY created_at DESC, id DESC
    `) as NoteRow[]

    return Response.json({ notes: rows.map(asNote) })
  } catch (caught) {
    console.error(caught)
    return Response.json({ error: 'The field could not be read.' }, { status: 503 })
  }
}

async function postCompetitors(request: Request, email: string): Promise<Response> {
  let body: {
    name?: unknown
    url?: unknown
    notes?: unknown
    priceLowPence?: unknown
    priceHighPence?: unknown
  }
  try {
    body = (await request.json()) as typeof body
  } catch {
    return Response.json({ error: 'The house could not be read.' }, { status: 400 })
  }

  const name = asText(body.name, maxName)
  if (!name) {
    return Response.json({ error: 'A name is needed.' }, { status: 400 })
  }

  const parsedUrl = parseHttpUrl(asText(body.url, maxUrl))
  if (parsedUrl == null) {
    return Response.json({ error: 'A web address must start with http or https.' }, { status: 400 })
  }

  const notes = asText(body.notes, maxNotes)
  const priceLowPence = asPence(body.priceLowPence)
  const priceHighPence = asPence(body.priceHighPence)
  if (priceLowPence === undefined || priceHighPence === undefined) {
    return Response.json({ error: 'Price is whole pence, or left empty.' }, { status: 400 })
  }
  if (priceLowPence != null && priceHighPence != null && priceLowPence > priceHighPence) {
    return Response.json({ error: 'The low price cannot sit above the high.' }, { status: 400 })
  }

  try {
    const sql = await withDb()
    const rows = (await sql`
      INSERT INTO competitor_notes (name, url, notes, price_low_pence, price_high_pence, created_by)
      VALUES (
        ${name},
        ${parsedUrl},
        ${notes},
        ${priceLowPence},
        ${priceHighPence},
        ${email}
      )
      ON CONFLICT (name) DO UPDATE SET
        url = EXCLUDED.url,
        notes = EXCLUDED.notes,
        price_low_pence = EXCLUDED.price_low_pence,
        price_high_pence = EXCLUDED.price_high_pence
      RETURNING id, name, url, notes, price_low_pence, price_high_pence, created_at
    `) as NoteRow[]

    const row = rows[0]
    if (!row) {
      return Response.json({ error: 'The house could not be kept.' }, { status: 500 })
    }

    return Response.json({ ok: true, note: asNote(row) })
  } catch (caught) {
    console.error(caught)
    return Response.json({ error: 'The atelier could not keep that house.' }, { status: 503 })
  }
}

function getPrices(): Response {
  return Response.json({
    vatNote: vatMethodNote,
    source: 'The shop and Stripe read prices from the catalogue. This list is the same page.',
    prices: products.filter((product) => !product.proof).map((product) => {
      const split = splitVat(product.pricePence)
      return {
        productId: product.id,
        name: productLineName(product),
        cut: product.cut,
        colour: product.colour,
        pricePence: product.pricePence,
        ...split,
      }
    }),
  })
}

async function backfillInvoices() {
  const sql = await withDb()
  const missing = (await sql`
    SELECT o.id
    FROM orders o
    LEFT JOIN invoices i ON i.order_id = o.id
    WHERE o.status = 'paid' AND i.id IS NULL
    ORDER BY o.created_at
    LIMIT 80
  `) as { id: string }[]
  for (const row of missing) {
    try {
      await ensureInvoiceForOrder(sql, row.id)
    } catch (caught) {
      console.error(caught)
    }
  }
  return sql
}

async function getAccounts(): Promise<Response> {
  try {
    const sql = await backfillInvoices()
    const rows = (await sql`
      SELECT number, email, customer_name, issued_at, net_pence, vat_pence, gross_pence
      FROM invoices
      ORDER BY issued_at DESC, id DESC
      LIMIT 200
    `) as {
      number: string
      email: string
      customer_name: string | null
      issued_at: string | Date
      net_pence: number
      vat_pence: number
      gross_pence: number
    }[]

    const journal = rows.map((row) => ({
      date: asIso(row.issued_at),
      reference: row.number,
      description: `Sale · ${row.customer_name || row.email}`,
      email: row.email,
      netPence: row.net_pence,
      vatPence: row.vat_pence,
      grossPence: row.gross_pence,
    }))

    const allTime = journal.reduce(
      (sum, row) => ({
        netPence: sum.netPence + row.netPence,
        vatPence: sum.vatPence + row.vatPence,
        grossPence: sum.grossPence + row.grossPence,
        count: sum.count + 1,
      }),
      { netPence: 0, vatPence: 0, grossPence: 0, count: 0 },
    )

    const monthStart = new Date()
    monthStart.setUTCDate(1)
    monthStart.setUTCHours(0, 0, 0, 0)
    const month = journal
      .filter((row) => new Date(row.date) >= monthStart)
      .reduce(
        (sum, row) => ({
          netPence: sum.netPence + row.netPence,
          vatPence: sum.vatPence + row.vatPence,
          grossPence: sum.grossPence + row.grossPence,
          count: sum.count + 1,
        }),
        { netPence: 0, vatPence: 0, grossPence: 0, count: 0 },
      )

    const refundedPence = asCount(
      (await sql`
        SELECT COALESCE(SUM(refunded_pence), 0)::int AS n FROM orders WHERE status = 'paid'
      `) as { n: number }[],
    )

    return Response.json({
      vatNote: vatMethodNote,
      refunds:
        'A full return, once Stripe has refunded it, is written here and the size is put back on the line.',
      refundedPence,
      month,
      allTime,
      journal,
    })
  } catch (caught) {
    console.error(caught)
    return Response.json({ error: 'The accounts could not be read.' }, { status: 503 })
  }
}

function asOrderId(value: string) {
  return value.startsWith('cs_') && value.length >= 20 ? value : ''
}

function namedCuts(
  lines: ReadonlyArray<{ description: string; size: number; quantity: number }>,
) {
  return lines
    .map((line) =>
      [
        line.description,
        line.size > 0 ? `size ${line.size}` : null,
        line.quantity > 1 ? String(line.quantity) : null,
      ]
        .filter(Boolean)
        .join(', '),
    )
    .join('\n')
}

async function getOrders(request?: Request): Promise<Response> {
  try {
    const sql = await backfillInvoices()
    const params = request ? new URL(request.url).searchParams : null
    const wanted = params ? asOrderId(params.get('id') ?? '') : ''
    const email = !wanted && params ? asEmailQuery(params.get('email') ?? '') : ''
    type OrderRow = {
      id: string
      email: string
      clerk_user_id: string | null
      status: string
      stage: string | null
      amount_pence: number
      refunded_pence: number
      currency: string
      carrier: string | null
      tracking: string | null
      tracking_href: string | null
      ready_week: string | Date | null
      stage_note: string | null
      note: string | null
      created_at: string | Date
      invoice_number: string | null
      customer_name: string | null
      shipping: unknown
    }
    const orders = (
      wanted
        ? await sql`
            SELECT o.id, o.email, o.clerk_user_id, o.status, o.stage, o.amount_pence, o.refunded_pence,
                   o.currency, o.carrier, o.tracking, o.tracking_href, o.ready_week, o.stage_note, o.note,
                   o.created_at, i.number AS invoice_number, i.customer_name,
                   COALESCE(i.shipping, o.shipping) AS shipping
            FROM orders o
            LEFT JOIN invoices i ON i.order_id = o.id
            WHERE o.status = 'paid' AND o.id = ${wanted}
            LIMIT 1
          `
        : email
          ? await sql`
              SELECT o.id, o.email, o.clerk_user_id, o.status, o.stage, o.amount_pence, o.refunded_pence,
                     o.currency, o.carrier, o.tracking, o.tracking_href, o.ready_week, o.stage_note, o.note,
                     o.created_at, i.number AS invoice_number, i.customer_name,
                     COALESCE(i.shipping, o.shipping) AS shipping
              FROM orders o
              LEFT JOIN invoices i ON i.order_id = o.id
              WHERE o.status = 'paid' AND lower(o.email) = ${email}
              ORDER BY o.created_at DESC
              LIMIT 80
            `
          : await sql`
              SELECT o.id, o.email, o.clerk_user_id, o.status, o.stage, o.amount_pence, o.refunded_pence,
                     o.currency, o.carrier, o.tracking, o.tracking_href, o.ready_week, o.stage_note, o.note,
                     o.created_at, i.number AS invoice_number, i.customer_name,
                     COALESCE(i.shipping, o.shipping) AS shipping
              FROM orders o
              LEFT JOIN invoices i ON i.order_id = o.id
              WHERE o.status = 'paid'
              ORDER BY o.created_at DESC
              LIMIT 80
            `
    ) as OrderRow[]

    const lines = (
      wanted
        ? await sql`
            SELECT l.order_id, l.product_id, l.size, l.quantity, l.amount_pence, l.description
            FROM order_lines l
            WHERE l.order_id = ${wanted}
          `
        : email
          ? await sql`
              SELECT l.order_id, l.product_id, l.size, l.quantity, l.amount_pence, l.description
              FROM order_lines l
              INNER JOIN orders o ON o.id = l.order_id
              WHERE o.status = 'paid' AND lower(o.email) = ${email}
            `
          : await sql`
              SELECT l.order_id, l.product_id, l.size, l.quantity, l.amount_pence, l.description
              FROM order_lines l
              INNER JOIN orders o ON o.id = l.order_id
              WHERE o.status = 'paid'
            `
    ) as {
      order_id: string
      product_id: string
      size: number
      quantity: number
      amount_pence: number
      description: string
    }[]

    const linesByOrder = new Map<string, typeof lines>()
    for (const line of lines) {
      const current = linesByOrder.get(line.order_id) ?? []
      current.push(line)
      linesByOrder.set(line.order_id, current)
    }

    return Response.json({
      orders: orders.map((order) => {
        const shipping = asShipping(order.shipping)
        return {
          id: order.id,
          email: order.email,
          customerName: (order.customer_name ?? shipping?.name ?? order.email).trim(),
          clerkUserId: order.clerk_user_id ?? '',
          status: order.status,
          stage: asWorkStage(order.stage),
          amountPence: order.amount_pence,
          refundedPence: order.refunded_pence ?? 0,
          currency: order.currency,
          carrier: order.carrier ?? '',
          tracking: order.tracking ?? '',
          trackingHref: asTrackingHref(order.tracking_href ?? ''),
          readyWeek: storedNamedFor(order.ready_week),
          stageNote: order.stage_note ?? '',
          note: order.note ?? '',
          shipping,
          createdAt: asIso(order.created_at),
          invoiceNumber: order.invoice_number ?? '',
          lines: (linesByOrder.get(order.id) ?? []).map((line) => ({
            productId: line.product_id,
            size: line.size,
            quantity: line.quantity,
            amountPence: line.amount_pence,
            description: line.description,
          })),
        }
      }),
    })
  } catch (caught) {
    console.error(caught)
    return Response.json({ error: 'The reservations could not be read.' }, { status: 503 })
  }
}

async function getDiary(): Promise<Response> {
  try {
    const sql = await withDb()
    const rows = (await sql`
      SELECT id, name, email, telephone, product_id, size, note, status, kind, reference,
             named_for, reply, created_at
      FROM appointments
      ORDER BY created_at DESC
      LIMIT 200
    `) as Parameters<typeof appointmentPublic>[0][]

    return Response.json({ appointments: rows.map(appointmentPublic) })
  } catch (caught) {
    console.error(caught)
    return Response.json({ error: 'The diary could not be read.' }, { status: 503 })
  }
}

async function getInvoices(request: Request): Promise<Response> {
  try {
    const sql = await backfillInvoices()
    const url = new URL(request.url)
    const raw = (url.searchParams.get('id') ?? url.searchParams.get('number') ?? '').trim()
    if (raw) {
      const numeric = Number(raw)
      const invoice =
        raw.startsWith('KL-')
          ? await loadInvoice(sql, { number: raw })
          : Number.isInteger(numeric) && numeric > 0
            ? await loadInvoice(sql, { id: numeric })
            : null
      if (!invoice) {
        return Response.json({ error: 'That record could not be found.' }, { status: 404 })
      }
      return Response.json({ invoice: invoicePublicView(invoice) })
    }

    const rows = (await sql`
      SELECT i.id, i.number, i.email, i.customer_name, i.issued_at, i.net_pence, i.vat_pence, i.gross_pence,
             o.id AS order_id, o.refunded_pence, o.amount_pence, o.stage
      FROM invoices i
      LEFT JOIN orders o ON o.id = i.order_id
      ORDER BY i.issued_at DESC, i.id DESC
      LIMIT 80
    `) as {
      id: number
      number: string
      email: string
      customer_name: string | null
      issued_at: string | Date
      net_pence: number
      vat_pence: number
      gross_pence: number
      order_id: string | null
      refunded_pence: number | null
      amount_pence: number | null
      stage: string | null
    }[]

    return Response.json({
      invoices: rows.map((row) => ({
        id: row.id,
        number: row.number,
        email: row.email,
        customerName: row.customer_name ?? row.email,
        issuedAt: asIso(row.issued_at),
        netPence: row.net_pence,
        vatPence: row.vat_pence,
        grossPence: row.gross_pence,
        orderId: row.order_id ?? '',
        refundedPence: row.refunded_pence ?? 0,
        amountPence: row.amount_pence ?? row.gross_pence,
        stage: asWorkStage(row.stage),
      })),
    })
  } catch (caught) {
    console.error(caught)
    return Response.json({ error: 'The records could not be read.' }, { status: 503 })
  }
}

/**
 * Customers: everyone with an account or a paid order, matched by email (guest checkouts
 * included). Spend is net of refunds. Name falls back to the latest invoice name.
 */
async function getMembers(): Promise<Response> {
  try {
    const sql = await withDb()
    const rows = (await sql`
      WITH paid AS (
        SELECT
          lower(o.email) AS email,
          COUNT(*)::int AS orders,
          COALESCE(SUM(GREATEST(0, o.amount_pence - o.refunded_pence)), 0)::int AS spent_pence,
          MIN(o.created_at) AS first_paid_at,
          MAX(o.created_at) AS last_paid_at,
          (ARRAY_AGG(o.id ORDER BY o.created_at DESC))[1] AS last_order_id
        FROM orders o
        WHERE o.status = 'paid'
        GROUP BY lower(o.email)
      ),
      invoice_names AS (
        SELECT DISTINCT ON (lower(o.email)) lower(o.email) AS email, i.customer_name
        FROM orders o
        JOIN invoices i ON i.order_id = o.id
        WHERE o.status = 'paid' AND COALESCE(i.customer_name, '') <> ''
        ORDER BY lower(o.email), o.created_at DESC
      )
      SELECT
        COALESCE(lower(m.email), p.email) AS email,
        COALESCE(NULLIF(m.name, ''), n.customer_name, '') AS name,
        COALESCE(m.created_at, p.first_paid_at) AS created_at,
        (m.email IS NOT NULL) AS has_account,
        COALESCE(p.orders, 0) AS orders,
        COALESCE(p.spent_pence, 0) AS spent_pence,
        p.last_paid_at,
        p.last_order_id
      FROM members m
      FULL OUTER JOIN paid p ON lower(m.email) = p.email
      LEFT JOIN invoice_names n ON n.email = COALESCE(lower(m.email), p.email)
      ORDER BY COALESCE(p.last_paid_at, m.created_at) DESC NULLS LAST
      LIMIT 500
    `) as {
      email: string
      name: string | null
      created_at: string | Date
      has_account: boolean
      orders: number
      spent_pence: number
      last_paid_at: string | Date | null
      last_order_id: string | null
    }[]

    return Response.json({
      members: rows.map((row) => ({
        email: row.email,
        name: row.name ?? '',
        hasAccount: Boolean(row.has_account),
        orders: Number(row.orders) || 0,
        spentPence: Number(row.spent_pence) || 0,
        lastPaidAt: row.last_paid_at ? asIso(row.last_paid_at) : '',
        lastOrderId: row.last_order_id ?? '',
        createdAt: asIso(row.created_at),
      })),
    })
  } catch (caught) {
    console.error(caught)
    return Response.json({ error: 'Customers could not be loaded.' }, { status: 503 })
  }
}

async function getCampaigns(): Promise<Response> {
  try {
    const sql = await withDb()
    const active = (await sql`
      SELECT COUNT(*)::int AS n FROM subscribers WHERE confirmed = true AND unsubscribed_at IS NULL
    `) as { n: number }[]
    const rows = (await sql`
      SELECT id, subject, recipients, failed, sent_by, sent_at
      FROM campaigns ORDER BY sent_at DESC LIMIT 50
    `) as {
      id: number
      subject: string
      recipients: number
      failed: number
      sent_by: string
      sent_at: string | Date
    }[]
    return Response.json({
      active: active[0]?.n ?? 0,
      campaigns: rows.map((row) => ({
        id: row.id,
        subject: row.subject,
        recipients: row.recipients,
        failed: row.failed,
        sentBy: row.sent_by,
        sentAt: asIso(row.sent_at),
      })),
    })
  } catch (caught) {
    console.error(caught)
    return Response.json({ error: 'The letters could not be read.' }, { status: 503 })
  }
}

async function postCampaign(request: Request, adminEmail: string): Promise<Response> {
  let body: Record<string, unknown>
  try {
    body = (await request.json()) as Record<string, unknown>
  } catch {
    return Response.json({ error: 'The letter could not be read.' }, { status: 400 })
  }
  const text = (key: string, max: number) =>
    typeof body[key] === 'string' ? (body[key] as string).trim().slice(0, max) : ''
  const draft = {
    subject: text('subject', 140),
    heading: text('heading', 140),
    body: text('body', 8000),
    ctaLabel: text('ctaLabel', 40),
    ctaHref: text('ctaHref', 500),
    image: text('image', 500),
    preheader: text('preheader', 150),
    products: body.products === true,
  }
  if (!draft.subject || !draft.body) {
    return Response.json({ error: 'A subject and a letter are needed.' }, { status: 400 })
  }
  for (const link of [draft.ctaHref, draft.image]) {
    if (link && !/^https:\/\//.test(link)) {
      return Response.json({ error: 'Links and images must start with https://' }, { status: 400 })
    }
  }

  try {
    const sql = await withDb()
    if (body.test === true) {
      const result = await sendCampaign(
        { ...draft, subject: `[Test] ${draft.subject}` },
        [{ email: adminEmail, token: '' }],
        `campaign-test/${adminEmail}/${Date.now()}`,
      )
      if (result.sent === 0) {
        return Response.json({ error: 'The test could not be sent.' }, { status: 502 })
      }
      return Response.json({ ok: true, test: true, to: adminEmail })
    }

    if (body.confirm !== 'SEND') {
      return Response.json({ error: 'Confirm before sending to the list.' }, { status: 400 })
    }
    const members = await activeList(sql)
    if (members.length === 0) {
      return Response.json({ error: 'No one is on the list yet.' }, { status: 400 })
    }
    const inserted = (await sql`
      INSERT INTO campaigns (subject, heading, body, cta_label, cta_href, image, sent_by)
      VALUES (${draft.subject}, ${draft.heading}, ${draft.body}, ${draft.ctaLabel}, ${draft.ctaHref}, ${draft.image}, ${adminEmail})
      RETURNING id
    `) as { id: number }[]
    const id = inserted[0].id
    const result = await sendCampaign(draft, members, `campaign/${id}`)
    await sql`UPDATE campaigns SET recipients = ${result.sent}, failed = ${result.failed} WHERE id = ${id}`
    return Response.json({ ok: true, id, sent: result.sent, failed: result.failed })
  } catch (caught) {
    console.error(caught)
    return Response.json({ error: 'The letter could not be sent.' }, { status: 503 })
  }
}

async function getList(): Promise<Response> {
  try {
    const sql = await withDb()
    const rows = (await sql`
      SELECT email, confirmed, source, created_at, confirmed_at, unsubscribed_at
      FROM subscribers
      ORDER BY confirmed DESC, created_at DESC
      LIMIT 400
    `) as {
      email: string
      unsubscribed_at: string | Date | null
      confirmed: boolean
      source: string
      created_at: string | Date
      confirmed_at: string | Date | null
    }[]

    return Response.json({
      subscribers: rows.map((row) => ({
        email: row.email,
        confirmed: Boolean(row.confirmed),
        unsubscribed: Boolean(row.unsubscribed_at),
        source: row.source,
        createdAt: asIso(row.created_at),
        confirmedAt: row.confirmed_at ? asIso(row.confirmed_at) : '',
      })),
    })
  } catch (caught) {
    console.error(caught)
    return Response.json({ error: 'The list could not be read.' }, { status: 503 })
  }
}

async function postDiary(request: Request): Promise<Response> {
  let body: { id?: unknown; status?: unknown; namedFor?: unknown; reply?: unknown }
  try {
    body = (await request.json()) as typeof body
  } catch {
    return Response.json({ error: 'The letter could not be read.' }, { status: 400 })
  }

  const id = Number(body.id)
  if (!Number.isInteger(id) || id < 1) {
    return Response.json({ error: 'That letter is not held.' }, { status: 400 })
  }
  const requested = typeof body.status === 'string' ? body.status.trim() : ''
  if (!isLetterStatus(requested)) {
    return Response.json({ error: 'A letter is new, seen, named, or refused.' }, { status: 400 })
  }
  const status = requested
  const namedFor = asNamedDay(body.namedFor)
  const reply = asLetterReply(body.reply)

  try {
    const sql = await withDb()
    const held = (await sql`
      SELECT id, name, email, kind, status, product_id, size, reference
      FROM appointments
      WHERE id = ${id}
    `) as {
      id: number
      name: string
      email: string
      kind: string | null
      status: string | null
      product_id: string | null
      size: number | null
      reference: string | null
    }[]
    const row = held[0]
    if (!row) {
      return Response.json({ error: 'That letter is not held.' }, { status: 404 })
    }

    const kind = asLetterKind(row.kind)
    const before = asLetterStatus(row.status)

    if ((status === 'new' || status === 'seen') && (before === 'named' || before === 'agreed' || before === 'refused')) {
      return Response.json({ error: 'The letter has already been answered.' }, { status: 400 })
    }
    if (status === 'named' && kind !== 'visit') {
      return Response.json({ error: 'A morning is named for a visit.' }, { status: 400 })
    }
    if (status === 'agreed' && kind !== 'return' && kind !== 'wait') {
      return Response.json({ error: 'A return is agreed, not a visit.' }, { status: 400 })
    }
    if (status === 'named' && !namedFor) {
      return Response.json({ error: 'A morning is needed.' }, { status: 400 })
    }

    if (status === 'agreed' && kind === 'wait') {
      if (!row.product_id || row.size == null) {
        return Response.json({ error: 'A size is needed.' }, { status: 400 })
      }
      await writeWhenSizeReturns(sql, row.product_id, row.size)
      return Response.json({
        ok: true,
        id: row.id,
        status: 'agreed' as const,
        namedFor: '',
        reply: 'The size is on the line.',
      })
    }

    const storedDay = status === 'named' ? namedFor : ''
    const storedReply = status === 'named' || status === 'refused' || status === 'agreed' ? reply : ''

    const updated = (await sql`
      UPDATE appointments
      SET
        status = ${status},
        named_for = ${storedDay || null},
        reply = ${storedReply}
      WHERE id = ${id}
      RETURNING id, status, named_for, reply
    `) as {
      id: number
      status: string
      named_for: string | Date | null
      reply: string | null
    }[]
    const kept = updated[0]
    if (!kept) {
      return Response.json({ error: 'That letter is not held.' }, { status: 404 })
    }

    if (status === 'named' || status === 'refused' || status === 'agreed') {
      const day = formatNamedDay(storedDay)
      if (status === 'named') {
        await sendMail({
          to: row.email,
          subject: 'A morning is named — Kiano London',
          text: visitNamedLetterText({ name: row.name, day, note: storedReply }),
          html: visitNamedLetterHtml({ name: row.name, day, note: storedReply }),
          idempotencyKey: `visit-named/${row.id}/${storedDay}`,
        })
      } else if (status === 'agreed') {
        await sendMail({
          to: row.email,
          subject: 'Send it back — Kiano London',
          text: returnAgreedLetterText({
            name: row.name,
            reference: row.reference ?? '',
            note: storedReply,
          }),
          html: returnAgreedLetterHtml({
            name: row.name,
            reference: row.reference ?? '',
            note: storedReply,
          }),
          idempotencyKey: `return-agreed/${row.id}`,
        })
      } else if (kind === 'return') {
        await sendMail({
          to: row.email,
          subject: 'The return cannot be taken — Kiano London',
          text: returnRefusedLetterText({
            name: row.name,
            reference: row.reference ?? '',
            note: storedReply,
          }),
          html: returnRefusedLetterHtml({
            name: row.name,
            reference: row.reference ?? '',
            note: storedReply,
          }),
          idempotencyKey: `return-refused/${row.id}`,
        })
      } else if (kind === 'wait') {
        const piece = row.product_id ? getProduct(row.product_id) : undefined
        const waitPiece = piece ? productLineName(piece) : 'a cut'
        const waitSize = row.size ? `size ${row.size}` : 'a size'
        await sendMail({
          to: row.email,
          subject: 'The house cannot write — Kiano London',
          text: waitRefusedLetterText({
            name: row.name,
            piece: waitPiece,
            size: waitSize,
            note: storedReply,
          }),
          html: waitRefusedLetterHtml({
            name: row.name,
            piece: waitPiece,
            size: waitSize,
            note: storedReply,
          }),
          idempotencyKey: `wait-refused/${row.id}`,
        })
      } else {
        await sendMail({
          to: row.email,
          subject: 'A morning cannot be kept — Kiano London',
          text: visitRefusedLetterText({ name: row.name, note: storedReply }),
          html: visitRefusedLetterHtml({ name: row.name, note: storedReply }),
          idempotencyKey: `visit-refused/${row.id}`,
        })
      }

      const members = (await sql`
        SELECT clerk_user_id FROM members WHERE lower(email) = lower(${row.email}) LIMIT 1
      `) as { clerk_user_id: string | null }[]
      const clerkUserId = members[0]?.clerk_user_id
      if (clerkUserId) {
        await recordNotice({
          audience: 'member',
          clerkUserId,
          kind: kind === 'return' ? 'return' : kind === 'wait' ? 'wait' : 'visit',
          title:
            status === 'named'
              ? 'A morning is named'
              : status === 'agreed'
                ? 'Send it back'
                : kind === 'return'
                  ? 'The return cannot be taken'
                  : kind === 'wait'
                    ? 'The house cannot write'
                    : 'A morning cannot be kept',
          body:
            status === 'named'
              ? `The house can keep the morning of ${day}.`
              : status === 'agreed'
                ? 'Send the piece back. This is not yet a refund.'
                : kind === 'return'
                  ? 'The house cannot take this return.'
                  : kind === 'wait'
                    ? 'The house cannot write if this size returns.'
                    : 'The house cannot keep a morning.',
          href: kind === 'wait' && row.product_id && getProduct(row.product_id)
            ? productPath(getProduct(row.product_id)!)
            : '/account',
          productIds: row.product_id ? [row.product_id] : undefined,
        })
      }
    }

    return Response.json({
      ok: true,
      id: kept.id,
      status: asLetterStatus(kept.status),
      namedFor: storedNamedFor(kept.named_for),
      reply: kept.reply ?? '',
    })
  } catch (caught) {
    console.error(caught)
    return Response.json({ error: 'The diary could not be kept.' }, { status: 503 })
  }
}

/** Order history: every admin change, plus notes. Read with ?section=history&order=<id>. */
async function logOrderEvent(
  sql: Awaited<ReturnType<typeof withDb>>,
  orderId: string,
  kind: 'stage' | 'dispatch' | 'week' | 'note' | 'refund',
  detail: string,
  adminEmail: string,
) {
  try {
    await sql`
      INSERT INTO order_events (order_id, kind, detail, admin_email)
      VALUES (${orderId}, ${kind}, ${detail.slice(0, 1000)}, ${adminEmail})
    `
  } catch (caught) {
    // History must never block the change it records.
    console.error(caught)
  }
}

async function getOrderHistory(request: Request): Promise<Response> {
  const orderId = (new URL(request.url).searchParams.get('order') ?? '').trim().slice(0, 200)
  if (!orderId) return Response.json({ error: 'Which order?' }, { status: 400 })
  try {
    const sql = await withDb()
    const order = (await sql`
      SELECT created_at, amount_pence, refunded_pence FROM orders WHERE id = ${orderId}
    `) as { created_at: string | Date; amount_pence: number; refunded_pence: number }[]
    if (!order[0]) return Response.json({ error: 'That order is not here.' }, { status: 404 })
    const rows = (await sql`
      SELECT id, kind, detail, admin_email, created_at
      FROM order_events
      WHERE order_id = ${orderId}
      ORDER BY created_at ASC, id ASC
      LIMIT 200
    `) as { id: string; kind: string; detail: string; admin_email: string; created_at: string | Date }[]
    return Response.json({
      events: [
        {
          id: 'paid',
          kind: 'paid',
          detail: `Paid ${formatGbpExact(order[0].amount_pence)}`,
          adminEmail: '',
          createdAt: asIso(order[0].created_at),
        },
        ...rows.map((row) => ({
          id: String(row.id),
          kind: row.kind,
          detail: row.detail,
          adminEmail: row.admin_email,
          createdAt: asIso(row.created_at),
        })),
      ],
    })
  } catch (caught) {
    console.error(caught)
    return Response.json({ error: 'History could not be loaded.' }, { status: 503 })
  }
}

/**
 * Refund from the admin. Asks Stripe to refund; the charge.refunded webhook then does
 * everything else as it already does for refunds made in Stripe (records the amount,
 * restocks on a full refund, emails the customer). One source of truth.
 */
async function postRefund(request: Request, adminEmail: string): Promise<Response> {
  let body: { orderId?: unknown; amountPence?: unknown }
  try {
    body = (await request.json()) as { orderId?: unknown; amountPence?: unknown }
  } catch {
    return Response.json({ error: 'The refund could not be read.' }, { status: 400 })
  }
  const orderId = typeof body.orderId === 'string' ? body.orderId.trim().slice(0, 200) : ''
  const amount = typeof body.amountPence === 'number' ? body.amountPence : Number.NaN
  if (!orderId || !Number.isInteger(amount) || amount < 1) {
    return Response.json({ error: 'Enter an amount to refund.' }, { status: 400 })
  }
  const secret = process.env.STRIPE_SECRET_KEY?.trim()
  if (!secret) return Response.json({ error: 'Stripe is not configured.' }, { status: 503 })

  try {
    const sql = await withDb()
    const rows = (await sql`
      SELECT amount_pence, refunded_pence FROM orders WHERE id = ${orderId} AND status = 'paid'
    `) as { amount_pence: number; refunded_pence: number }[]
    const order = rows[0]
    if (!order) return Response.json({ error: 'That order is not here.' }, { status: 404 })
    const remaining = order.amount_pence - (order.refunded_pence ?? 0)
    if (amount > remaining) {
      return Response.json(
        { error: `At most ${formatGbpExact(remaining)} can still be refunded on this order.` },
        { status: 400 },
      )
    }

    const stripe = new Stripe(secret)
    const session = await stripe.checkout.sessions.retrieve(orderId)
    const paymentIntent =
      typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id
    if (!paymentIntent) {
      return Response.json({ error: 'Stripe has no payment for this order.' }, { status: 409 })
    }
    const refund = await stripe.refunds.create(
      {
        payment_intent: paymentIntent,
        amount,
        reason: 'requested_by_customer',
        metadata: { order_id: orderId, requested_by: adminEmail },
      },
      // Same order state + same amount = same refund, so a double click can't refund twice.
      { idempotencyKey: `admin-refund/${orderId}/${order.refunded_pence ?? 0}/${amount}` },
    )
    await logOrderEvent(
      sql,
      orderId,
      'refund',
      `Refund of ${formatGbpExact(amount)} requested from the admin (Stripe: ${refund.status})`,
      adminEmail,
    )
    return Response.json({ ok: true, status: refund.status })
  } catch (caught) {
    console.error(caught)
    const message =
      caught && typeof caught === 'object' && 'message' in caught && typeof caught.message === 'string'
        ? caught.message
        : ''
    return Response.json(
      { error: message ? `Stripe refused the refund: ${message}` : 'The refund could not be made.' },
      { status: 502 },
    )
  }
}

/**
 * Discount codes: Stripe promotion codes over a coupon (Clover API: promotion.coupon).
 * Checkout already has allow_promotion_codes, and totals/invoices use Stripe's
 * amount after discount, so nothing else needs to change.
 */
function stripeOrNull() {
  const secret = process.env.STRIPE_SECRET_KEY?.trim()
  return secret ? new Stripe(secret) : null
}

async function getCodes(): Promise<Response> {
  const stripe = stripeOrNull()
  if (!stripe) return Response.json({ error: 'Stripe is not configured.' }, { status: 503 })
  try {
    const list = await stripe.promotionCodes.list({ limit: 100, expand: ['data.promotion.coupon'] })
    return Response.json({
      codes: list.data.map((promo) => {
        const coupon =
          promo.promotion && typeof promo.promotion.coupon === 'object' && promo.promotion.coupon
            ? promo.promotion.coupon
            : null
        return {
          id: promo.id,
          code: promo.code,
          active: promo.active,
          percentOff: coupon?.percent_off ?? null,
          amountOffPence: coupon?.amount_off ?? null,
          timesRedeemed: promo.times_redeemed,
          maxRedemptions: promo.max_redemptions ?? null,
          expiresAt: promo.expires_at ? new Date(promo.expires_at * 1000).toISOString() : '',
          firstOrderOnly: Boolean(promo.restrictions?.first_time_transaction),
          createdAt: new Date(promo.created * 1000).toISOString(),
        }
      }),
    })
  } catch (caught) {
    console.error(caught)
    return Response.json({ error: 'Discount codes could not be loaded from Stripe.' }, { status: 502 })
  }
}

async function postCodes(request: Request, adminEmail: string): Promise<Response> {
  const stripe = stripeOrNull()
  if (!stripe) return Response.json({ error: 'Stripe is not configured.' }, { status: 503 })
  let body: Record<string, unknown>
  try {
    body = (await request.json()) as Record<string, unknown>
  } catch {
    return Response.json({ error: 'That could not be read.' }, { status: 400 })
  }

  try {
    if (body.action === 'active') {
      const id = typeof body.id === 'string' ? body.id : ''
      if (!id.startsWith('promo_')) return Response.json({ error: 'Which code?' }, { status: 400 })
      await stripe.promotionCodes.update(id, { active: body.active === true })
      return Response.json({ ok: true })
    }

    if (body.action !== 'create') return Response.json({ error: 'Unknown action.' }, { status: 400 })
    const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : ''
    if (!/^[A-Z0-9][A-Z0-9-]{2,29}$/.test(code)) {
      return Response.json(
        { error: 'Codes are 3–30 letters, numbers or dashes, e.g. LAUNCH10.' },
        { status: 400 },
      )
    }
    const percent = typeof body.percentOff === 'number' ? body.percentOff : null
    const amount = typeof body.amountOffPence === 'number' ? body.amountOffPence : null
    if ((percent === null) === (amount === null)) {
      return Response.json({ error: 'Choose a percentage or an amount off.' }, { status: 400 })
    }
    if (percent !== null && !(Number.isInteger(percent) && percent >= 1 && percent <= 90)) {
      return Response.json({ error: 'Percentage must be a whole number from 1 to 90.' }, { status: 400 })
    }
    if (amount !== null && !(Number.isInteger(amount) && amount >= 100 && amount <= 50000)) {
      return Response.json({ error: 'Amount off must be from £1 to £500.' }, { status: 400 })
    }
    const max = typeof body.maxRedemptions === 'number' ? body.maxRedemptions : null
    if (max !== null && !(Number.isInteger(max) && max >= 1 && max <= 100000)) {
      return Response.json({ error: 'Usage limit must be a whole number, 1 or more.' }, { status: 400 })
    }
    let expiresAt: number | undefined
    if (typeof body.expiresOn === 'string' && body.expiresOn) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(body.expiresOn)) {
        return Response.json({ error: 'Expiry must be a date.' }, { status: 400 })
      }
      // End of that day in London (23:59:59; 22:59:59 UTC in summer, 23:59:59 in winter).
      const endUtc = Date.parse(`${body.expiresOn}T23:59:59Z`)
      const offset = londonDay(new Date(endUtc)) === body.expiresOn ? 0 : 3600
      expiresAt = Math.floor(endUtc / 1000) - offset
      if (expiresAt * 1000 <= Date.now()) {
        return Response.json({ error: 'Expiry must be in the future.' }, { status: 400 })
      }
    }

    const coupon = await stripe.coupons.create({
      name: code,
      duration: 'once',
      ...(percent !== null ? { percent_off: percent } : { amount_off: amount ?? 0, currency: 'gbp' }),
      metadata: { created_by: adminEmail, source: 'kiano-admin' },
    })
    const promo = await stripe.promotionCodes.create({
      promotion: { type: 'coupon', coupon: coupon.id },
      code,
      ...(max !== null ? { max_redemptions: max } : {}),
      ...(expiresAt ? { expires_at: expiresAt } : {}),
      ...(body.firstOrderOnly === true ? { restrictions: { first_time_transaction: true } } : {}),
      metadata: { created_by: adminEmail },
    })
    return Response.json({ ok: true, id: promo.id, code: promo.code })
  } catch (caught) {
    console.error(caught)
    const message =
      caught && typeof caught === 'object' && 'message' in caught && typeof caught.message === 'string'
        ? caught.message
        : ''
    return Response.json({ error: message ? `Stripe: ${message}` : 'That could not be saved.' }, { status: 502 })
  }
}

async function postOrderNote(request: Request, adminEmail: string): Promise<Response> {
  let body: { orderId?: unknown; text?: unknown }
  try {
    body = (await request.json()) as { orderId?: unknown; text?: unknown }
  } catch {
    return Response.json({ error: 'The note could not be read.' }, { status: 400 })
  }
  const orderId = typeof body.orderId === 'string' ? body.orderId.trim().slice(0, 200) : ''
  const text = typeof body.text === 'string' ? body.text.trim().slice(0, 1000) : ''
  if (!orderId || !text) return Response.json({ error: 'Write a note first.' }, { status: 400 })
  try {
    const sql = await withDb()
    const found = (await sql`SELECT id FROM orders WHERE id = ${orderId}`) as { id: string }[]
    if (!found[0]) return Response.json({ error: 'That order is not here.' }, { status: 404 })
    await logOrderEvent(sql, orderId, 'note', text, adminEmail)
    return Response.json({ ok: true })
  } catch (caught) {
    console.error(caught)
    return Response.json({ error: 'The note could not be saved.' }, { status: 503 })
  }
}

async function postWork(request: Request, adminEmail: string): Promise<Response> {
  let body: {
    orderId?: unknown
    stage?: unknown
    carrier?: unknown
    tracking?: unknown
    trackingHref?: unknown
    readyWeek?: unknown
    reason?: unknown
  }
  try {
    body = (await request.json()) as typeof body
  } catch {
    return Response.json({ error: 'The work could not be read.' }, { status: 400 })
  }

  const orderId = typeof body.orderId === 'string' ? body.orderId.trim() : ''
  const stage = typeof body.stage === 'string' ? body.stage.trim() : ''
  if (!orderId) {
    return Response.json({ error: 'A reservation is needed.' }, { status: 400 })
  }
  if (!isWorkStage(stage)) {
    return Response.json({ error: 'That stage is not kept.' }, { status: 400 })
  }

  const carrier = stage === 'sent' ? asCarrier(typeof body.carrier === 'string' ? body.carrier : '') : ''
  const tracking = stage === 'sent' ? asTrackingCode(typeof body.tracking === 'string' ? body.tracking : '') : ''
  const givenHref =
    stage === 'sent' ? asTrackingHref(typeof body.trackingHref === 'string' ? body.trackingHref : '') : ''
  // No link pasted: build one for Royal Mail / Parcelforce from the number.
  const trackingHref = givenHref || (stage === 'sent' ? asTrackingHref(trackingLinkFor(carrier, tracking)) : '')
  const namedWeek = asNamedWeek(body.readyWeek)
  const reason = asWorkReason(body.reason)

  try {
    const sql = await withDb()
    const current = (await sql`
      SELECT id, stage, clerk_user_id, email, carrier, tracking, tracking_href,
             ready_week, stage_note, note, amount_pence, refunded_pence
      FROM orders
      WHERE id = ${orderId} AND status = 'paid'
    `) as {
      id: string
      stage: string
      clerk_user_id: string | null
      email: string
      carrier: string | null
      tracking: string | null
      tracking_href: string | null
      ready_week: string | Date | null
      stage_note: string | null
      note: string | null
      amount_pence: number
      refunded_pence: number
    }[]
    const row = current[0]
    if (!row) {
      return Response.json({ error: 'That reservation is not held.' }, { status: 404 })
    }
    if (isFullyReturned(row.amount_pence, row.refunded_pence ?? 0)) {
      return Response.json({ error: 'That cut has been returned.' }, { status: 409 })
    }

    const before = asWorkStage(row.stage)
    const backwards = isWorkBackwards(before, stage)
    if (backwards && !reason) {
      return Response.json({ error: 'A reason is needed if the cut is held back.' }, { status: 400 })
    }

    const previousWeek = storedNamedFor(row.ready_week)
    if (body.readyWeek !== undefined && body.readyWeek !== '' && !namedWeek) {
      return Response.json({ error: 'A week is needed.' }, { status: 400 })
    }
    const storedWeek = namedWeek || previousWeek
    const weekChanged = Boolean(namedWeek) && namedWeek !== previousWeek
    const stageNote = backwards ? reason : ''
    const dispatchChanged =
      stage === 'sent' &&
      (asCarrier(row.carrier) !== carrier ||
        asTrackingCode(row.tracking) !== tracking ||
        asTrackingHref(row.tracking_href) !== trackingHref)

    if (before === stage && !dispatchChanged && !weekChanged && !backwards) {
      return Response.json({
        ok: true,
        orderId: row.id,
        stage,
        readyWeek: storedWeek,
        stageNote: row.stage_note ?? '',
      })
    }

    await sql`
      UPDATE orders
      SET
        stage = ${stage},
        carrier = ${carrier},
        tracking = ${tracking},
        tracking_href = ${trackingHref},
        ready_week = ${storedWeek || null},
        stage_note = ${backwards ? stageNote : before === stage ? (row.stage_note ?? '') : ''}
      WHERE id = ${orderId} AND status = 'paid'
    `

    if (before !== stage) {
      await logOrderEvent(
        sql,
        orderId,
        'stage',
        `${stageName[before]} → ${stageName[stage]}${backwards && reason ? ` (reason: ${reason})` : ''}`,
        adminEmail,
      )
    }
    if (dispatchChanged) {
      await logOrderEvent(sql, orderId, 'dispatch', dispatchLine(carrier, tracking), adminEmail)
    }
    if (weekChanged) {
      await logOrderEvent(sql, orderId, 'week', `Ready week of ${formatNamedWeek(storedWeek)}`, adminEmail)
    }

    const held = (await sql`
      SELECT product_id, description, size, quantity FROM order_lines WHERE order_id = ${orderId}
    `) as { product_id: string; description: string; size: number; quantity: number }[]
    const cuts = [...new Set(held.map((line) => line.product_id))]
    const cutsText = namedCuts(held)

    if (row.clerk_user_id && (before !== stage || dispatchChanged || weekChanged)) {
      if (backwards) {
        await recordNotice({
          audience: 'member',
          clerkUserId: row.clerk_user_id,
          kind: 'work',
          title: 'The cut has been held back',
          body: reason,
          href: '/account',
          productIds: cuts,
        })
      } else if (before !== stage && stage !== 'reserved') {
        const copy = workCopy[stage]
        const bodyLine = stage === 'sent' ? dispatchLine(carrier, tracking) : copy.memberBody
        await recordNotice({
          audience: 'member',
          clerkUserId: row.clerk_user_id,
          kind: 'work',
          title: copy.memberTitle,
          body: bodyLine,
          href: '/account',
          productIds: cuts,
          nativePush: stage === 'sent',
          channel: stage === 'sent' ? 'left' : 'word',
        })
      } else if (weekChanged) {
        const week = formatNamedWeek(namedWeek)
        await recordNotice({
          audience: 'member',
          clerkUserId: row.clerk_user_id,
          kind: 'work',
          title: 'A week is named',
          body: `The house names the week of ${week}.`,
          href: '/account',
          productIds: cuts,
        })
      }
    }

    if (row.email) {
      if (backwards) {
        await sendMail({
          to: row.email,
          subject: 'An update on your order — Kiano London',
          text: workBackLetterText({ stage: workCopy[stage].line, reason }),
          html: workBackLetterHtml({ stage: workCopy[stage].line, reason }),
          idempotencyKey: `work-back/${row.id}/${before}/${stage}`,
        })
      } else {
        if (weekChanged) {
          const week = formatNamedWeek(namedWeek)
          await sendMail({
            to: row.email,
            subject: 'Your order will be ready soon — Kiano London',
            text: workWeekLetterText({ week }),
            html: workWeekLetterHtml({ week }),
            idempotencyKey: `work-week/${row.id}/${namedWeek}`,
          })
        }
        if (before !== stage && stage === 'cutting') {
          await sendMail({
            to: row.email,
            subject: 'We are preparing your order — Kiano London',
            text: cuttingLetterText({ cuts: cutsText, accountUrl: housePath('/account') }),
            html: cuttingLetterHtml({ cuts: cutsText, accountUrl: housePath('/account') }),
            idempotencyKey: `work-cutting/${row.id}`,
          })
        }
        if (before !== stage && stage === 'packed') {
          const cardUrl = housePath(`/order/card?session_id=${encodeURIComponent(row.id)}`)
          await sendMail({
            to: row.email,
            subject: 'Your order is packed — Kiano London',
            text: packedLetterText({ cuts: cutsText, note: row.note ?? '', cardUrl }),
            html: packedLetterHtml({ cuts: cutsText, note: row.note ?? '', cardUrl }),
            idempotencyKey: `work-packed/${row.id}/${before}`,
          })
        }
        if (stage === 'sent' && (before !== stage || dispatchChanged)) {
          const how = dispatchLine(carrier, tracking)
          const cardUrl = housePath(`/order/card?session_id=${encodeURIComponent(row.id)}`)
          await sendMail({
            to: row.email,
            subject: 'Your order has been sent — Kiano London',
            text: sentLetterText({ how, cuts: cutsText, cardUrl, trackingHref }),
            html: sentLetterHtml({ how, cuts: cutsText, cardUrl, trackingHref }),
            idempotencyKey: `work-sent/${row.id}/${carrier}/${tracking}`,
          })
        }
      }
    }

    return Response.json({
      ok: true,
      orderId: row.id,
      stage,
      readyWeek: storedWeek,
      stageNote: backwards ? reason : before === stage ? (row.stage_note ?? '') : '',
    })
  } catch (caught) {
    console.error(caught)
    return Response.json({ error: 'The work could not be kept.' }, { status: 503 })
  }
}

type PlateOutRow = {
  plate_id: string
  posted_at: string | Date
  ig_media_id: string
  permalink: string
}

const knownPlates = new Set(instagramPlates.map((plate) => plate.id))

function asPlatePost(row: PlateOutRow) {
  return {
    plateId: row.plate_id,
    postedAt: asIso(row.posted_at),
    igMediaId: row.ig_media_id ?? '',
    permalink: row.permalink ?? '',
  }
}

async function getPlates(): Promise<Response> {
  try {
    const sql = await withDb()
    const rows = (await sql`
      SELECT plate_id, posted_at, ig_media_id, permalink
      FROM instagram_out
      ORDER BY posted_at ASC
    `) as PlateOutRow[]
    return Response.json({ posts: rows.map(asPlatePost) })
  } catch (caught) {
    console.error(caught)
    return Response.json({ error: 'The plates could not be read.' }, { status: 503 })
  }
}

async function postPlates(request: Request, email: string): Promise<Response> {
  let body: { plateId?: unknown; igMediaId?: unknown; permalink?: unknown }
  try {
    body = (await request.json()) as typeof body
  } catch {
    return Response.json({ error: 'The plate could not be read.' }, { status: 400 })
  }

  const plateId = asText(body.plateId, 80)
  if (!knownPlates.has(plateId)) {
    return Response.json({ error: 'This still is not in the book.' }, { status: 400 })
  }

  const igMediaId = asText(body.igMediaId, 80)
  const permalink = asText(body.permalink, maxUrl)

  try {
    const sql = await withDb()
    const rows = (await sql`
      INSERT INTO instagram_out (plate_id, ig_media_id, permalink, posted_by)
      VALUES (${plateId}, ${igMediaId}, ${permalink}, ${email})
      ON CONFLICT (plate_id) DO UPDATE SET
        ig_media_id = EXCLUDED.ig_media_id,
        permalink = EXCLUDED.permalink,
        posted_by = EXCLUDED.posted_by
      RETURNING plate_id, posted_at, ig_media_id, permalink
    `) as PlateOutRow[]
    const row = rows[0]
    if (!row) {
      return Response.json({ error: 'The plate could not be kept.' }, { status: 500 })
    }
    return Response.json({ ok: true, post: asPlatePost(row) })
  } catch (caught) {
    console.error(caught)
    return Response.json({ error: 'The plate could not be kept.' }, { status: 503 })
  }
}

async function handle(request: Request, method: Method): Promise<Response> {
  // Monday summary: called by the Vercel scheduler (vercel.json crons), never by a person.
  if (method === 'GET' && new URL(request.url).searchParams.get('section') === 'digest') {
    if (!cronAuthorized(request)) return Response.json({ error: 'Not the house.' }, { status: 401 })
    return sendDigest()
  }

  const section = sectionOf(request)
  if (!section) {
    return Response.json({ error: 'This page of the ledger is not kept.' }, { status: 404 })
  }

  const gate = await requireAdmin(request)
  if (gate.ok === false) return gate.error

  if (method === 'GET') {
    if (section === 'summary') return getSummary()
    if (section === 'today') return getToday()
    if (section === 'health') return getHealth()
    if (section === 'history') return getOrderHistory(request)
    if (section === 'codes') return getCodes()
    if (section === 'inventory') return getInventory()
    if (section === 'competitors') return getCompetitors()
    if (section === 'prices') return getPrices()
    if (section === 'accounts') return getAccounts()
    if (section === 'orders') return getOrders()
    if (section === 'invoices') return getInvoices(request)
    if (section === 'members') return getMembers()
    if (section === 'list') return getList()
    if (section === 'campaigns') return getCampaigns()
    if (section === 'work') return getOrders(request)
    if (section === 'diary') return getDiary()
    if (section === 'figures') return getFigures()
    if (section === 'plates') return getPlates()
    return Response.json({ error: 'This page of the ledger is written, not read.' }, { status: 405 })
  }

  if (section === 'inventory') return postInventory(request, gate.email)
  if (section === 'competitors') return postCompetitors(request, gate.email)
  if (section === 'diary') return postDiary(request)
  if (section === 'work') return postWork(request, gate.email)
  if (section === 'note') return postOrderNote(request, gate.email)
  if (section === 'refund') return postRefund(request, gate.email)
  if (section === 'codes') return postCodes(request, gate.email)
  if (section === 'plates') return postPlates(request, gate.email)
  if (section === 'campaigns') return postCampaign(request, gate.email)
  return Response.json({ error: 'This page of the ledger is read only.' }, { status: 405 })
}

export async function GET(request: Request): Promise<Response> {
  return handle(request, 'GET')
}

export async function POST(request: Request): Promise<Response> {
  return handle(request, 'POST')
}
