import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

/**
 * Crawlers, audit tools and headless renderers take one snapshot and never scroll, so
 * anything waiting on the observer reads as hidden to them (headings flagged "Hidden").
 * They get the content in its settled state; people still get the reveal.
 */
const automatedAgent = /bot|crawl|spider|slurp|lighthouse|pagespeed|screaming frog|sitebulb|headless/i

export function shouldSkipReveal() {
  if (typeof window === 'undefined') return true
  if (typeof IntersectionObserver === 'undefined') return true
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true
  if (navigator.webdriver) return true
  return automatedAgent.test(navigator.userAgent)
}

export function useInViewOnce() {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const node = ref.current
    if (!node) return

    if (shouldSkipReveal()) {
      setVisible(true)
      return
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        // 12% of the block, or a quarter of the screen for blocks too tall to ever reach 12%.
        const screen = entry.rootBounds?.height ?? window.innerHeight
        if (
          entry.isIntersecting &&
          (entry.intersectionRatio >= 0.12 || entry.intersectionRect.height >= screen * 0.25)
        ) {
          setVisible(true)
          observer.disconnect()
        }
      },
      // Start just before the block enters (was 8% after), so it is mostly in by the time it is seen.
      { threshold: [0, 0.05, 0.12], rootMargin: '0px 0px 10% 0px' },
    )

    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  return { ref, visible }
}

type Props = {
  children: ReactNode
  className?: string
  delay?: number
}

export function Reveal({ children, className, delay = 0 }: Props) {
  const { ref, visible } = useInViewOnce()

  return (
    <div
      ref={ref}
      className={cn('reveal', visible && 'is-visible', className)}
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
    >
      {children}
    </div>
  )
}
