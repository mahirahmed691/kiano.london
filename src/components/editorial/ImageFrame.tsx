import { WovenLabel } from '@/components/brand/WovenLabel'
import { type ProductColour } from '@/data/products'
import { cn } from '@/lib/cn'
import { Img } from '@/components/ui/Img'

type Props = {
  src: string
  alt: string
  className?: string
  imgClassName?: string
  eager?: boolean
  objectPosition?: string
  caption?: string
  colour?: ProductColour
  /** Drawn width as a media-query list; most frames sit in a half-width column. */
  sizes?: string
}

export function ImageFrame({
  src,
  alt,
  className,
  imgClassName,
  eager = false,
  objectPosition = 'center',
  caption,
  colour,
  sizes = '(min-width: 1024px) 50vw, 100vw',
}: Props) {
  return (
    <figure className={cn(className)}>
      <div className="img-zoom relative h-full w-full overflow-hidden bg-ivory-deep">
        <Img
          src={src}
          sizes={sizes}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          className={cn('size-full object-cover', imgClassName)}
          style={{ objectPosition }}
        />
        {colour ? (
          <WovenLabel
            size="sm"
            colour={colour}
            className="pointer-events-none absolute bottom-3 left-3 z-10"
          />
        ) : null}
      </div>
      {caption ? (
        <figcaption className="mt-4 text-[10px] uppercase tracking-[0.28em] text-stone">
          {caption}
        </figcaption>
      ) : null}
    </figure>
  )
}
