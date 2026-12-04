import { Link } from 'react-router-dom'
import { Reveal } from '@/components/ui/Reveal'
import { scentComing, scentPath, type Scent } from '@/data/scent'
import { Img } from '@/components/ui/Img'

type Props = {
  scent: Scent
  index?: string
  className?: string
  delay?: number
}

export function ScentCard({ scent, index, className, delay = 0 }: Props) {
  return (
    <Reveal delay={delay} className={className}>
      <article className="group">
        <Link to={scentPath(scent)} className="block" aria-label={`${scent.name}, coming`}>
          <div className="img-zoom relative aspect-[3/4] overflow-hidden bg-ivory-deep">
            <Img
              src={scent.image}
              sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
              alt={scent.imageAlt}
              loading="lazy"
              decoding="async"
              className="size-full object-cover"
              style={scent.objectPosition ? { objectPosition: scent.objectPosition } : undefined}
            />
          </div>
          <div className="mt-6 flex items-baseline justify-between gap-4">
            <div>
              {index ? (
                <p className="mb-2 text-[10px] uppercase tracking-[0.32em] text-stone">{index}</p>
              ) : null}
              <h3 className="font-display text-2xl font-light leading-tight tracking-[-0.02em] md:text-[1.65rem]">
                {scent.name}
              </h3>
              <p className="mt-1.5 text-[13px] font-light leading-snug text-stone">
                {scent.line}
              </p>
            </div>
            <p className="shrink-0 text-[11px] tracking-[0.16em] text-ink-soft">{scentComing}</p>
          </div>
        </Link>
      </article>
    </Reveal>
  )
}
