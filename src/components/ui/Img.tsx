import { type ComponentPropsWithoutRef } from 'react'
import manifest from '@/data/image-manifest.json'

type Entry = { width: number; height: number; avif?: number[]; webp: number[]; png: number[] }
const images = manifest as unknown as Record<string, Entry>

type Props = Omit<ComponentPropsWithoutRef<'img'>, 'src' | 'srcSet' | 'width' | 'height'> & {
  src: string
  alt: string
  /**
   * How wide the image is drawn, as a media-query list. Defaults to full viewport width,
   * which is right for full-bleed stills; pass something tighter for cards and thumbnails.
   */
  sizes?: string
}

/** The optimised variant path for a source in /images, e.g. /images/opt/jubbah-black-4k-480.webp */
function variant(src: string, width: number, ext: 'avif' | 'webp' | 'png') {
  const file = src.slice(src.lastIndexOf('/') + 1)
  const stem = file.slice(0, file.lastIndexOf('.'))
  return `/images/opt/${stem}-${width}.${ext}`
}

export function imageEntry(src: string): Entry | undefined {
  return images[src]
}

/**
 * An <img> that serves AVIF (WebP fallback) at the right width and always carries intrinsic
 * width/height (so the browser reserves space and nothing shifts). Sources not in
 * the manifest (remote URLs, SVGs) render as a plain <img>.
 *
 * Variants are built by scripts/optimise-images.py into public/images/opt.
 */
export function Img({ src, alt, sizes = '100vw', loading = 'lazy', decoding = 'async', ...rest }: Props) {
  const entry = images[src]

  if (!entry) {
    return <img src={src} alt={alt} loading={loading} decoding={decoding} {...rest} />
  }

  const avifSet = (entry.avif ?? []).map((w) => `${variant(src, w, 'avif')} ${w}w`).join(', ')
  const webpSet = entry.webp.map((w) => `${variant(src, w, 'webp')} ${w}w`).join(', ')
  // PNG marks fall back to the smallest PNG wide enough for 2x at their drawn size;
  // the original stays the fallback for photographs (WebP covers every current browser).
  const fallback = entry.png.length ? variant(src, entry.png[entry.png.length - 1], 'png') : src

  return (
    <picture className="contents">
      {avifSet && <source type="image/avif" srcSet={avifSet} sizes={sizes} />}
      <source type="image/webp" srcSet={webpSet} sizes={sizes} />
      <img
        src={fallback}
        alt={alt}
        width={entry.width}
        height={entry.height}
        loading={loading}
        decoding={decoding}
        {...rest}
      />
    </picture>
  )
}
