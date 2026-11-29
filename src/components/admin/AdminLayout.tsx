import { Show, useUser } from '@clerk/react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { AdminCommand, openAdminSearch } from '@/components/admin/AdminCommand'
import { AdminSubnav } from '@/components/admin/AdminSubnav'
import { Button, TextLink } from '@/components/ui/Button'
import { Container, Section } from '@/components/ui/Container'
import { Body, Display, Eyebrow } from '@/components/ui/Heading'
import { isAdminUser } from '@/lib/admin'
import { clerkEnabled } from '@/lib/clerk'
import { cn } from '@/lib/cn'
import { getShareMeta } from '@/lib/share'
import { usePageMeta } from '@/lib/usePageMeta'

/** Sheets laid out for paper: no admin chrome at all. */
export function isAdminPrintSheet(pathname: string) {
  return (
    /^\/admin\/invoices\/.+/.test(pathname) ||
    pathname === '/admin/work/card' ||
    pathname === '/admin/work/table' ||
    pathname === '/admin/work/box' ||
    pathname === '/admin/diary/book' ||
    pathname === '/admin/cuts/book'
  )
}

export function AdminLayout() {
  const { pathname } = useLocation()
  const printSheet = isAdminPrintSheet(pathname)
  usePageMeta(getShareMeta('/admin'))

  if (printSheet) {
    return (
      <Section className="bg-ivory text-ink pt-10 print:py-8 [font-variant-numeric:lining-nums_tabular-nums]">
        <Container>
          {clerkEnabled ? <AdminGate printSheet /> : null}
        </Container>
      </Section>
    )
  }

  return (
    // lining-nums: the display face draws old-style figures (0 like "o", 1 like "I").
    <div className="min-h-svh bg-ivory text-ink [font-variant-numeric:lining-nums_tabular-nums]">
      <AdminBar />
      {clerkEnabled ? (
        <AdminGate printSheet={false} />
      ) : (
        <div className="px-6 py-10 md:px-10">
          <Body>Account is not configured. Set Clerk, then list the house emails.</Body>
        </div>
      )}
    </div>
  )
}

function AdminBar() {
  return (
    <header
      className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-rule bg-ivory/95 px-5 backdrop-blur print:hidden md:px-8"
      style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
    >
      <Link to="/admin" className="flex items-baseline gap-3">
        <span className="font-display text-xl tracking-[0.12em]">KIANO</span>
        <span className="text-[10px] uppercase tracking-[0.28em] text-stone">Admin</span>
      </Link>
      <div className="flex items-center gap-5">
        {clerkEnabled ? <SearchButton /> : null}
        <Link
          to="/"
          className="text-[11px] uppercase tracking-[0.22em] text-ink-soft transition-opacity hover:opacity-70"
        >
          View shop →
        </Link>
      </div>
    </header>
  )
}

/** Opens the ⌘K search. Admins only; rendered only when Clerk is configured (useUser needs it). */
function SearchButton() {
  const { user } = useUser()
  if (!isAdminUser(user)) return null
  const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(openAdminSearch))}
      className="flex items-center gap-2 border border-rule px-2.5 py-1 text-[12px] text-ink-soft transition-colors hover:border-ink hover:text-ink"
    >
      <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" aria-hidden="true">
        <circle cx="11" cy="11" r="6.5" />
        <path d="m16 16 4.5 4.5" />
      </svg>
      Search
      <kbd className="hidden text-[10px] text-stone sm:inline">{mac ? '⌘K' : 'Ctrl K'}</kbd>
    </button>
  )
}

function AdminGate({ printSheet }: { printSheet: boolean }) {
  const { user, isLoaded } = useUser()
  const { pathname } = useLocation()

  if (!isLoaded) {
    return <p className="px-6 py-10 text-[15px] font-light text-ink-soft md:px-10">Loading…</p>
  }

  return (
    <>
      <Show when="signed-out">
        <Gatehouse>
          <SignedOutBoard redirect={pathname} />
        </Gatehouse>
      </Show>
      <Show when="signed-in">
        {isAdminUser(user) ? (
          printSheet ? (
            <Outlet />
          ) : (
            <AdminFrame>
              <div
                className={cn(
                  'min-w-0 px-5 pt-6 pb-24 md:px-10 md:pt-10 lg:px-14',
                  // Working headings: the editorial display sizes are for the shop.
                  '[&_h1]:!text-3xl md:[&_h1]:!text-4xl [&_h1]:!mt-0',
                )}
              >
                <Outlet />
              </div>
            </AdminFrame>
          )
        ) : (
          <Gatehouse>
            <ClosedBoard />
          </Gatehouse>
        )}
      </Show>
    </>
  )
}

const railKey = 'kiano-admin-rail'

function readCollapsed() {
  try {
    return window.localStorage.getItem(railKey) === 'collapsed'
  } catch {
    return false
  }
}

/**
 * Sidebar + page. The menu width lives in --admin-nav so anything pinned beside it
 * (the bulk bar on Orders) follows when it collapses.
 */
function AdminFrame({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(readCollapsed)

  useEffect(() => {
    try {
      window.localStorage.setItem(railKey, collapsed ? 'collapsed' : 'open')
    } catch {
      // Private mode: it just will not be remembered.
    }
  }, [collapsed])

  useEffect(() => {
    // "[" toggles the menu, unless typing.
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== '[' || event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return
      setCollapsed((value) => !value)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div
      className={cn(
        'md:grid md:grid-cols-[var(--admin-nav)_minmax(0,1fr)] md:transition-[grid-template-columns] md:duration-200',
        collapsed
          ? '[--admin-nav:3.5rem]'
          : '[--admin-nav:13rem] lg:[--admin-nav:15rem]',
      )}
    >
      <AdminSubnav collapsed={collapsed} onToggle={() => setCollapsed((value) => !value)} />
      {children}
      <AdminCommand />
    </div>
  )
}

function Gatehouse({ children }: { children: ReactNode }) {
  return <div className="mx-auto max-w-2xl px-6 py-16 md:py-24">{children}</div>
}

function SignedOutBoard({ redirect }: { redirect: string }) {
  return (
    <>
      <Eyebrow>Admin</Eyebrow>
      <Display as="h1" className="mt-4 text-4xl md:text-5xl">
        Sign in to the admin.
      </Display>
      <Body className="mt-6">
        Use atelier@kiano.london or the address that runs the shop.
      </Body>
      <div className="mt-10">
        <Button to={`/sign-in?redirect_url=${encodeURIComponent(redirect)}`} variant="solid">
          Sign in
        </Button>
      </div>
    </>
  )
}

function ClosedBoard() {
  return (
    <>
      <Eyebrow>Admin</Eyebrow>
      <Display as="h1" className="mt-4 text-4xl md:text-5xl">
        This account isn’t an admin.
      </Display>
      <Body className="mt-6">
        It can shop, but it can’t open the admin. Sign in with atelier@kiano.london, or the
        Gmail that runs the shop.
      </Body>
      <div className="mt-10">
        <TextLink to="/account">Your orders</TextLink>
      </div>
    </>
  )
}
