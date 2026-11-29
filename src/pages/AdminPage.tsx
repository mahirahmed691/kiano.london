import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { AdminActivity } from '@/components/admin/AdminActivity'
import { AdminHealth } from '@/components/admin/AdminHealth'
import { useLedger } from '@/components/admin/ledger-state'
import { useToday, type Today, type TodayOrder } from '@/components/admin/useToday'
import { Display } from '@/components/ui/Heading'
import { getProduct, productLineName } from '@/data/products'
import {
  dueCopy,
  dueDay,
  formatDay,
  stageName,
  urgencyOf,
  workingDaysUntil,
  type Urgency,
} from '@/lib/admin-today'
import { cn } from '@/lib/cn'
import { formatGbp } from '@/lib/money'
import { isWorkStage, type WorkStage } from '@/lib/work'

function pieceName(productId: string) {
  const product = getProduct(productId)
  return product ? productLineName(product) : productId
}

type Dated = TodayOrder & { stageId: WorkStage; due: string; daysLeft: number; urgency: Urgency }

function dated(orders: TodayOrder[]): Dated[] {
  return orders
    .map((order) => {
      const due = dueDay(new Date(order.createdAt))
      const daysLeft = workingDaysUntil(due)
      return {
        ...order,
        stageId: isWorkStage(order.stage) ? order.stage : 'reserved',
        due,
        daysLeft,
        urgency: urgencyOf(daysLeft),
      }
    })
    .sort((a, b) => a.daysLeft - b.daysLeft)
}

const tone: Record<Urgency, string> = {
  late: 'border-[#9b2c2c] bg-[#9b2c2c]/[0.06]',
  soon: 'border-bronze bg-bronze/[0.08]',
  ok: 'border-rule',
}

function Tile({
  label,
  value,
  note,
  to,
  urgency = 'ok',
  muted,
}: {
  label: string
  value: string | number
  note?: string
  to: string
  urgency?: Urgency
  muted?: boolean
}) {
  return (
    <Link
      to={to}
      className={cn(
        'block border px-4 py-3 transition-colors hover:bg-ivory-deep',
        tone[urgency],
        muted && 'opacity-55',
      )}
    >
      <p className="text-[10px] uppercase tracking-[0.22em] text-stone">{label}</p>
      <p className="mt-1 font-display text-3xl font-light tabular-nums">{value}</p>
      {note ? <p className="mt-0.5 text-[12px] font-light text-ink-soft">{note}</p> : null}
    </Link>
  )
}

function Takings({ today }: { today: Today }) {
  const t = today.takings
  const cell = (label: string, pence: number, orders: number) => (
    <div className="border-l border-rule pl-4 first:border-l-0 first:pl-0">
      <p className="text-[10px] uppercase tracking-[0.22em] text-stone">{label}</p>
      <p className="mt-1 font-display text-2xl font-light tabular-nums">{formatGbp(pence)}</p>
      <p className="text-[12px] font-light text-ink-soft">
        {orders} {orders === 1 ? 'order' : 'orders'}
      </p>
    </div>
  )
  return (
    <div className="grid grid-cols-3 gap-4">
      {cell('Today', t.todayPence, t.todayOrders)}
      {cell('Last 7 days', t.weekPence, t.weekOrders)}
      {cell('Last 30 days', t.monthPence, t.monthOrders)}
    </div>
  )
}

function DueList({ orders }: { orders: Dated[] }) {
  if (orders.length === 0) {
    return <p className="text-[14px] font-light text-ink-soft">No open orders. Nothing to make or send.</p>
  }
  return (
    <ol className="divide-y divide-rule border-y border-rule">
      {orders.slice(0, 12).map((order) => (
        <li key={order.id}>
          <Link
            to={`/admin/work?order=${encodeURIComponent(order.id)}`}
            className="grid grid-cols-[1fr_auto] items-baseline gap-x-4 gap-y-0.5 py-2.5 transition-colors hover:bg-ivory-deep md:grid-cols-[7rem_1fr_9rem_11rem]"
          >
            <span className="text-[12px] tabular-nums text-stone">
              {order.invoiceNumber ? `#${order.invoiceNumber}` : order.id.slice(-8)}
            </span>
            <span className="truncate text-[14px] font-light">{order.customerName || 'Customer'}</span>
            <span className="text-[12px] text-ink-soft">{stageName[order.stageId]}</span>
            <span
              className={cn(
                'text-right text-[12px] tabular-nums',
                order.urgency === 'late' && 'font-medium text-[#9b2c2c]',
                order.urgency === 'soon' && 'text-[#7a5c2e]',
                order.urgency === 'ok' && 'text-ink-soft',
              )}
              title={`Send by ${formatDay(order.due)}`}
            >
              {dueCopy(order.daysLeft)}
            </span>
          </Link>
        </li>
      ))}
    </ol>
  )
}

function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-10">
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <h2 className="text-[11px] uppercase tracking-[0.22em] text-ink">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

function MoreLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="text-[12px] text-ink-soft underline underline-offset-4 hover:text-ink">
      {children}
    </Link>
  )
}

export function AdminPage() {
  const { today, error, readAt } = useToday()
  const { ledger } = useLedger()
  const dateLine = new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'Europe/London',
  }).format(new Date())

  const orders = today ? dated(today.openOrders) : []
  const count = (stage: WorkStage) => orders.filter((order) => order.stageId === stage).length
  const late = orders.filter((order) => order.urgency === 'late').length
  const soon = orders.filter((order) => order.urgency === 'soon').length
  const soldOut = today?.lowStock.filter((row) => row.quantity <= 0) ?? []
  const low = today?.lowStock.filter((row) => row.quantity > 0) ?? []

  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <Display as="h1">Today</Display>
        <p className="text-[13px] font-light text-stone">
          {dateLine}
          {readAt ? (
            <span className="ml-2">
              · updated{' '}
              {readAt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
            </span>
          ) : null}
        </p>
      </div>

      {error ? (
        <p className="mt-6 text-[15px] font-light text-ink" role="alert">
          {error}
        </p>
      ) : !today ? (
        <p className="mt-6 text-[15px] font-light text-ink-soft">Loading…</p>
      ) : (
        <>
          <Section title="Needs doing">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
              <Tile
                label="Late"
                value={late}
                note="past the 10-day promise"
                to="/admin/work?due=late"
                urgency={late ? 'late' : 'ok'}
                muted={!late}
              />
              <Tile
                label="Due in 2 days"
                value={soon}
                note="send by then"
                to="/admin/work?due=soon"
                urgency={soon ? 'soon' : 'ok'}
                muted={!soon}
              />
              <Tile label={stageName.reserved} value={count('reserved')} to="/admin/work?stage=reserved" muted={!count('reserved')} />
              <Tile label={stageName.cloth} value={count('cloth')} to="/admin/work?stage=cloth" muted={!count('cloth')} />
              <Tile label={stageName.cutting} value={count('cutting')} to="/admin/work?stage=cutting" muted={!count('cutting')} />
              <Tile
                label={stageName.packed}
                value={count('packed')}
                note="add tracking when sent"
                to="/admin/work?stage=packed"
                urgency={count('packed') ? 'soon' : 'ok'}
                muted={!count('packed')}
              />
              <Tile
                label="New messages"
                value={today.newMessages}
                to="/admin/diary"
                urgency={today.newMessages ? 'soon' : 'ok'}
                muted={!today.newMessages}
              />
              <Tile
                label="Sizes sold out"
                value={soldOut.length}
                note={low.length ? `${low.length} more at 3 or fewer` : undefined}
                to="/admin/cuts"
                urgency={soldOut.length ? 'soon' : 'ok'}
                muted={!soldOut.length && !low.length}
              />
            </div>
          </Section>

          <Section title="Takings" action={<MoreLink to="/admin/figures">All sales</MoreLink>}>
            <Takings today={today} />
          </Section>

          <Section
            title={`Open orders, by due date${orders.length > 12 ? ` (12 of ${orders.length})` : ''}`}
            action={
              <span className="flex gap-4">
                <MoreLink to="/admin/work/table">Print the table</MoreLink>
                <MoreLink to="/admin/work">All orders</MoreLink>
              </span>
            }
          >
            <DueList orders={orders} />
          </Section>

          <Section title="Recent activity">
            <AdminActivity />
          </Section>

          {today.lowStock.length ? (
            <Section title="Running low" action={<MoreLink to="/admin/cuts">Update stock</MoreLink>}>
              <ul className="divide-y divide-rule border-y border-rule">
                {today.lowStock.map((row) => (
                  <li
                    key={`${row.productId}-${row.size}`}
                    className="grid grid-cols-[1fr_4rem_6rem] items-baseline gap-4 py-2 text-[14px] font-light"
                  >
                    <span className="truncate">{pieceName(row.productId)}</span>
                    <span className="tabular-nums text-ink-soft">Size {row.size}</span>
                    <span
                      className={cn(
                        'text-right tabular-nums',
                        row.quantity <= 0 ? 'text-[#9b2c2c]' : 'text-[#7a5c2e]',
                      )}
                    >
                      {row.quantity <= 0 ? 'Sold out' : `${row.quantity} left`}
                    </span>
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}

          <Section title="Setup">
            <AdminHealth />
          </Section>

          {ledger ? (
            <Section title="At a glance">
              <dl className="grid grid-cols-2 gap-4 text-[13px] font-light sm:grid-cols-4">
                {[
                  ['Places left in the run', ledger.cutsRemaining],
                  ['Orders all time', ledger.orders],
                  ['Customers with accounts', ledger.members],
                  ['Mailing list', `${ledger.listConfirmed} (+${ledger.listHeld} unconfirmed)`],
                ].map(([label, value]) => (
                  <div key={String(label)}>
                    <dt className="text-[10px] uppercase tracking-[0.22em] text-stone">{label}</dt>
                    <dd className="mt-1 font-display text-xl tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
            </Section>
          ) : null}
        </>
      )}
    </>
  )
}
