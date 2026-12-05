import { useEffect, useId, useRef, useState } from 'react'
import { NavLink } from 'react-router-dom'
import { WovenLabel } from '@/components/brand/WovenLabel'
import { TextLink } from '@/components/ui/Button'
import { jubbahs, productLineName, productPath, type ProductColour } from '@/data/products'
import { cn } from '@/lib/cn'
import { Img } from '@/components/ui/Img'

type MegaId = 'shop' | 'collection' | 'craft'

type MegaItem = {
  id: MegaId
  label: string
  to: string
}

/** Four places, in reading order. The house gathers story, making, scent and contact. */
const navItems: (MegaItem | { id?: undefined; label: string; to: string })[] = [
  { id: 'shop', label: 'Shop', to: '/shop' },
  { id: 'collection', label: 'Collection', to: '/collection' },
  { label: 'Lookbook', to: '/stills' },
  { id: 'craft', label: 'The House', to: '/story' },
]

const OPEN_MS = 140
const CLOSE_MS = 240

function PieceStill({
  to,
  src,
  alt,
  objectPosition,
  name,
  kicker,
  colour,
}: {
  to: string
  src: string
  alt: string
  objectPosition?: string
  name: string
  kicker?: string
  colour?: ProductColour
}) {
  return (
    <li>
      <NavLink to={to} className="group block">
        <span className="img-zoom relative block aspect-[3/4] overflow-hidden bg-ivory-deep">
          <Img
            src={src}
            sizes="(min-width: 1024px) 20vw, 33vw"
            alt={alt}
            className="h-full w-full object-cover"
            style={objectPosition ? { objectPosition } : undefined}
          />
          {colour ? (
            <WovenLabel
              size="sm"
              colour={colour}
              className="pointer-events-none absolute bottom-3 left-3 z-10"
            />
          ) : null}
        </span>
        {kicker ? (
          <span className="mt-4 block text-[11px] uppercase tracking-[0.22em] text-stone">
            {kicker}
          </span>
        ) : null}
        <span className="mt-2 block font-display text-xl font-light tracking-[-0.02em] text-ink md:text-2xl">
          {name}
        </span>
      </NavLink>
    </li>
  )
}

function HouseLinks() {
  return (
    <div>
      <p className="text-[11px] uppercase tracking-[0.22em] text-stone">The house</p>
      <ul className="mt-5 space-y-3">
        <li>
          <TextLink to="/stills">Explore the Kiano lookbook</TextLink>
        </li>
        <li>
          <TextLink to="/scent">Scent</TextLink>
        </li>
        <li>
          <TextLink to="/story">Story</TextLink>
        </li>
        <li>
          <TextLink to="/craftsmanship">Craftsmanship</TextLink>
        </li>
        <li>
          <TextLink to="/contact">Contact</TextLink>
        </li>
      </ul>
    </div>
  )
}

function ShopPanel({ onNavigate }: { onNavigate: () => void }) {
  return (
    <div className="grid gap-12 lg:grid-cols-12" onClick={onNavigate}>
      <div className="lg:col-span-9">
        <p className="text-[11px] uppercase tracking-[0.22em] text-stone">Urban Emirati</p>
        <ul className="mt-6 grid grid-cols-3 gap-4 md:gap-6">
          {jubbahs.map((piece) => (
            <PieceStill
              key={piece.id}
              to={productPath(piece)}
              src={piece.image}
              alt={piece.imageAlt}
              objectPosition={piece.objectPosition}
              kicker={piece.colour}
              colour={piece.colour}
              name={productLineName(piece)}
            />
          ))}
        </ul>
      </div>
      <div className="flex flex-col justify-between gap-10 lg:col-span-3 lg:border-l lg:border-rule lg:pl-10">
        <HouseLinks />
        <TextLink to="/shop">The Shop</TextLink>
      </div>
    </div>
  )
}

function CollectionPanel({ onNavigate }: { onNavigate: () => void }) {
  return (
    <div className="grid gap-12 lg:grid-cols-12" onClick={onNavigate}>
      <div className="lg:col-span-9">
        <p className="text-[11px] uppercase tracking-[0.22em] text-stone">Urban Emirati</p>
        <ul className="mt-6 grid grid-cols-3 gap-4 md:gap-6">
          {jubbahs.map((piece) => (
            <PieceStill
              key={piece.id}
              to={productPath(piece)}
              src={piece.image}
              alt={piece.imageAlt}
              objectPosition={piece.objectPosition}
              kicker={piece.colour}
              colour={piece.colour}
              name={productLineName(piece)}
            />
          ))}
        </ul>
      </div>
      <div className="flex flex-col justify-between gap-10 lg:col-span-3 lg:border-l lg:border-rule lg:pl-10">
        <HouseLinks />
        <TextLink to="/collection">The Collection</TextLink>
      </div>
    </div>
  )
}

function CraftPanel({ onNavigate }: { onNavigate: () => void }) {
  return (
    <div className="grid gap-12 lg:grid-cols-12" onClick={onNavigate}>
      <div className="lg:col-span-5">
        <p className="text-[11px] uppercase tracking-[0.22em] text-stone">The House</p>
        <p className="mt-6 max-w-xl font-display text-3xl font-light leading-snug tracking-[-0.02em] text-ink md:text-4xl">
          Handmade in the UAE in small runs: how the Urban Emirati is cut and sewn.
        </p>
        <ul className="mt-10 grid max-w-md grid-cols-2 gap-x-8 gap-y-4">
          <li>
            <TextLink to="/story">Story</TextLink>
          </li>
          <li>
            <TextLink to="/craftsmanship">Craftsmanship</TextLink>
          </li>
          <li>
            <TextLink to="/craftsmanship-details">The making</TextLink>
          </li>
          <li>
            <TextLink to="/scent">Scent</TextLink>
          </li>
          <li>
            <TextLink to="/contact">Contact</TextLink>
          </li>
          <li>
            <TextLink to="/size-guide">Size guide</TextLink>
          </li>
        </ul>
      </div>
      <div className="lg:col-span-4">
        <NavLink to="/craftsmanship" className="group block">
          <span className="img-zoom relative block aspect-[4/5] overflow-hidden bg-ivory-deep">
            <Img
              src="/images/stitch-pad.jpg"
              sizes="(min-width: 1024px) 33vw, 100vw"
              alt="Hand stitching through cloth, close up."
              className="h-full w-full object-cover object-[center_40%]"
            />
          </span>
          <span className="mt-4 block text-[11px] uppercase tracking-[0.22em] text-stone">
            Craft &amp; process
          </span>
          <span className="mt-2 block font-display text-xl font-light tracking-[-0.02em] text-ink md:text-2xl">
            Closer.
          </span>
        </NavLink>
      </div>
      <div className="flex flex-col justify-between gap-10 lg:col-span-3 lg:border-l lg:border-rule lg:pl-10">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-stone">Questions</p>
          <p className="mt-5 text-[14px] font-light leading-relaxed text-ink-soft">
            Not sure of your size or have a question about an order? Write to us.
          </p>
          <div className="mt-6">
            <TextLink to="/contact">Contact us</TextLink>
          </div>
        </div>
      </div>
    </div>
  )
}

type Props = {
  inverted: boolean
  installed?: boolean
}

export function MegaMenu({ inverted, installed = false }: Props) {
  const [open, setOpen] = useState<MegaId | null>(null)
  const openTimer = useRef(0)
  const closeTimer = useRef(0)
  const panelRef = useRef<HTMLDivElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const panelId = useId()

  function clearTimers() {
    window.clearTimeout(openTimer.current)
    window.clearTimeout(closeTimer.current)
  }

  function openNow(id: MegaId) {
    clearTimers()
    setOpen(id)
  }

  function scheduleOpen(id: MegaId) {
    window.clearTimeout(closeTimer.current)
    if (open === id) return
    if (open) {
      setOpen(id)
      return
    }
    window.clearTimeout(openTimer.current)
    openTimer.current = window.setTimeout(() => setOpen(id), OPEN_MS)
  }

  function scheduleClose() {
    window.clearTimeout(openTimer.current)
    closeTimer.current = window.setTimeout(() => setOpen(null), CLOSE_MS)
  }

  function closeNow() {
    clearTimers()
    setOpen(null)
  }

  useEffect(() => () => clearTimers(), [])

  useEffect(() => {
    if (!open) return
    const onPointer = (event: PointerEvent) => {
      if (rootRef.current?.contains(event.target as Node)) return
      closeNow()
    }
    document.addEventListener('pointerdown', onPointer)
    return () => document.removeEventListener('pointerdown', onPointer)
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeNow()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  const triggerClass = (isActive: boolean) =>
    cn(
      'relative text-[10px] uppercase tracking-[0.28em] transition-opacity after:absolute after:-bottom-2 after:left-0 after:h-px after:w-full after:origin-left after:bg-current after:transition-transform after:duration-500 after:ease-[cubic-bezier(0.22,1,0.36,1)]',
      inverted && 'drop-shadow-[0_1px_8px_rgba(0,0,0,0.55)]',
      isActive ? 'opacity-100' : 'opacity-70 hover:opacity-100',
      isActive ? 'after:scale-x-100' : 'after:scale-x-0',
    )

  return (
    <div
      ref={rootRef}
      className={cn('house-browser-nav', installed ? 'hidden' : 'hidden lg:block')}
      onMouseLeave={scheduleClose}
      onMouseEnter={() => window.clearTimeout(closeTimer.current)}
    >
      <nav aria-label="Primary">
        <ul className="flex flex-nowrap items-center gap-x-6 xl:gap-x-9">
          {navItems.map((item) => {
            if (!item.id) {
              return (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    className={({ isActive }) => triggerClass(isActive)}
                    onMouseEnter={scheduleClose}
                    onFocus={scheduleClose}
                  >
                    {item.label}
                  </NavLink>
                </li>
              )
            }
            const id = item.id
            const expanded = open === id
            return (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  aria-expanded={expanded}
                  aria-controls={panelId}
                  aria-haspopup="true"
                  className={({ isActive }) => triggerClass(isActive || expanded)}
                  onMouseEnter={() => scheduleOpen(id)}
                  onFocus={() => openNow(id)}
                  onKeyDown={(event) => {
                    if (event.key === 'ArrowDown') {
                      event.preventDefault()
                      openNow(id)
                      window.requestAnimationFrame(() => {
                        panelRef.current
                          ?.querySelector<HTMLAnchorElement>('a[href]')
                          ?.focus()
                      })
                    }
                    if (event.key === 'Escape') closeNow()
                  }}
                >
                  {item.label}
                </NavLink>
              </li>
            )
          })}
        </ul>
      </nav>

      <div
        ref={panelRef}
        id={panelId}
        role="region"
        aria-label="The line"
        aria-hidden={!open}
        inert={!open}
        className={cn(
          'absolute inset-x-0 top-full bg-ivory text-ink transition-[opacity,transform] duration-300 ease-out',
          open
            ? 'visible translate-y-0 opacity-100'
            : 'invisible pointer-events-none -translate-y-1 opacity-0',
          'motion-reduce:transform-none',
        )}
      >
        <div className="border-t border-rule px-6 py-10 md:px-12 md:py-12 lg:px-16 xl:px-24">
          {open === 'shop' ? <ShopPanel onNavigate={closeNow} /> : null}
          {open === 'collection' ? <CollectionPanel onNavigate={closeNow} /> : null}
          {open === 'craft' ? <CraftPanel onNavigate={closeNow} /> : null}
        </div>
      </div>
    </div>
  )
}
