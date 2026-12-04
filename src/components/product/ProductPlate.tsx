import { type Ref } from 'react'
import { WovenLabel } from '@/components/brand/WovenLabel'
import { type ProductColour, type ProductImage } from '@/data/products'
import { cn } from '@/lib/cn'
import { Img } from '@/components/ui/Img'

type Props = {
  image: ProductImage
  colour?: ProductColour
  first?: boolean
  onLook: () => void
}

export function PieceHero({
  image,
  colour,
  onLook,
  ref,
  name,
  price,
}: {
  image: ProductImage
  colour?: ProductColour
  onLook: () => void
  ref?: Ref<HTMLElement>
  /** Shown over the foot of the still, so the first screen says what and how much. */
  name?: string
  price?: string
}) {
  return (
    <section
      ref={ref}
      data-still
      className="relative min-h-[100svh] snap-start overflow-hidden bg-night"
    >
      <Img
        src={image.src}
        alt={image.alt}
        sizes="100vw"
        className="still-in still-drift absolute inset-0 size-full object-cover"
        style={image.objectPosition ? { objectPosition: image.objectPosition } : undefined}
        fetchPriority="high"
        loading="eager"
        decoding="async"
      />
      <div className="scrim-night-top absolute inset-x-0 top-0 h-40" aria-hidden="true" />
      {name ? (
        <>
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-linear-to-t from-night/55 via-night/15 to-transparent"
            aria-hidden="true"
          />
          <div className="copy-in pointer-events-none absolute bottom-[6.75rem] left-5 z-10 text-left text-ivory md:right-8 md:bottom-9 md:left-auto md:text-right">
            {/* The page's h1: first on the page and visible on arrival. */}
            <h1 className="font-display text-3xl font-light leading-tight tracking-[-0.01em] md:text-4xl">
              {name}
            </h1>
            {price ? (
              <p className="mt-1 text-[11px] uppercase tracking-[0.28em] text-ivory/85">{price}</p>
            ) : null}
          </div>
        </>
      ) : null}
      <WovenLabel
        size="md"
        colour={colour}
        className="pointer-events-none absolute bottom-5 left-5 z-10 md:bottom-8 md:left-8"
      />
      <button
        type="button"
        className="absolute inset-0 z-[1]"
        aria-label={`Look closer: ${image.alt}`}
        onClick={onLook}
      />
    </section>
  )
}

export function ProductPlate({ image, colour, first = false, onLook }: Props) {
  return (
    <div
      className={cn(
        'relative w-full snap-start overflow-hidden bg-ivory-deep img-zoom',
        first ? 'xl:min-h-[calc(100svh-7rem)]' : 'aspect-3/4',
      )}
    >
      <Img
        src={image.src}
        alt={image.alt}
        sizes="(min-width: 1280px) 55vw, 100vw"
        loading={first ? 'eager' : 'lazy'}
        decoding="async"
        className={cn('absolute inset-0 size-full object-cover', first && 'still-in')}
        style={image.objectPosition ? { objectPosition: image.objectPosition } : undefined}
      />
      <WovenLabel
        size={first ? 'md' : 'sm'}
        colour={colour}
        className="pointer-events-none absolute bottom-5 left-5 z-10 md:bottom-8 md:left-8"
      />
      <button
        type="button"
        className="absolute inset-0 z-[1]"
        aria-label={`Look closer: ${image.alt}`}
        onClick={onLook}
      />
    </div>
  )
}
