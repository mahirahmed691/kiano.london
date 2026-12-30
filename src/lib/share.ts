import { thisWeekPlate, thisWeekShopPlate } from './instagram-plates.js'
import { creedIntent, creedSpoken, creedWoven } from '../data/creed.js'
import { getProduct, productPath } from '../data/products.js'
import { getScent, scentPath } from '../data/scent.js'

export type PageMeta = {
  title: string
  description: string
  path: string
  image?: string
  imageAlt?: string
  robots?: string
}

const defaultImage = '/images/og.jpg'
const defaultAlt = 'Kiano London. Urban Emirati garments.'

const pages: Record<string, PageMeta> = {
  '/': {
    // Search titles carry the words people search (thobe, jubbah, men's); the page copy stays the house's own.
    title: "Kiano London | Men's Thobes & Jubbahs, Modest Menswear UK",
    description:
      "Men's thobes and jubbahs, handmade in the UAE and sent from Manchester. Sizes 52–60.",
    path: '/',
    image: '/images/jubbah-black-4k.jpg',
    imageAlt: 'Urban Emirati in black, worn at full length.',
  },
  '/shop': {
    title: "Shop Men's Thobes & Jubbahs: Urban Emirati | Kiano London",
    description: "Shop the Urban Emirati men's thobe in stone grey, cream and black. Sizes 52 to 60, in stock now.",
    path: '/shop',
    image: '/images/jubbah-sand-gan.jpg',
    imageAlt: 'Urban Emirati in cream: collarless round neck, hem to the ankle.',
  },
  '/collection': {
    title: "Men's Thobe Collection: Urban Emirati — Kiano London",
    description:
      "The Urban Emirati men's thobe in stone grey, cream and black, light cotton viscose. Sizes 52–60.",
    path: '/collection',
    image: '/images/jubbah-sand-gan.jpg',
    imageAlt: 'Urban Emirati in cream, a modest column.',
  },
  '/scent': {
    title: 'The Scent: Mayfair, Bond Street, Kensington — Kiano London',
    description:
      'Mayfair, Bond Street and Kensington, in Arabian Oud and eau de parfum. The scent is coming.',
    path: '/scent',
    image: '/images/scent-mayfair.jpg',
    imageAlt: 'Mayfair: a bottle of Kiano London, Arabian Oud, in still light.',
  },
  '/story': {
    title: 'Our Story: A London House of the Garment — Kiano London',
    description:
      `A London house of the garment, handmade in the UAE. ${creedSpoken}`,
    path: '/story',
    image: '/images/look-lanesborough.jpg',
    imageAlt: 'A white thobe worn outside a stone building.',
  },
  '/stills': {
    title: 'Lookbook: The Urban Emirati, Worn — Kiano London',
    description:
      `One still a week. ${creedWoven}`,
    path: '/stills',
    image: '/images/jubbah-black-4k.jpg',
    imageAlt: 'Urban Emirati in black, worn at full length.',
  },
  '/craftsmanship': {
    title: 'Handmade Thobes: Craftsmanship in the UAE — Kiano London',
    description:
      'Cloth, pattern, stitch and finish: how the Urban Emirati is built, by hand in the UAE.',
    path: '/craftsmanship',
    image: '/images/worsted-wool.jpg',
    imageAlt: 'A needle on charcoal cloth: the stitch that holds the column.',
  },
  '/craftsmanship-details': {
    title: 'The Making: Seam, Neck and Fastening — Kiano London',
    description:
      'The seam, the round neck, the ball-button front and the cuff: how the column is built.',
    path: '/craftsmanship-details',
    image: '/images/stitch-felled.jpg',
    imageAlt: 'A felled seam at close range.',
  },
  '/contact': {
    title: 'Contact the Atelier — Kiano London',
    description:
      `Questions about sizing, an order or delivery. ${creedIntent}`,
    path: '/contact',
    image: '/images/cutting-room.jpg',
    imageAlt: 'Paper, shears, and cloth: the work of a thobe.',
  },
  '/cookies': {
    title: 'Cookie Policy and Browser Storage — Kiano London',
    description: 'What Kiano London keeps in the browser. The bag, the account, and this notice.',
    path: '/cookies',
  },
  '/privacy': {
    title: 'Privacy Policy: Your Data — Kiano London',
    description: 'How Kiano London holds your name, email and reservation: what is kept, why, and your rights.',
    path: '/privacy',
  },
  '/terms': {
    title: 'Terms and Conditions of Sale — Kiano London',
    description: 'The terms on which a Kiano London piece is sold: price, delivery, cancellation, and your rights.',
    path: '/terms',
  },
  '/returns': {
    title: 'Returns: 14 Days, Free in the UK — Kiano London',
    description: 'Returns within 14 days, free in the UK. Unworn, unwashed, tags attached. No exchanges.',
    path: '/returns',
  },
  '/size-guide': {
    title: "Men's Thobe & Jubbah Size Guide: 52–60 | Kiano London",
    description: "Men's thobe measurements for every Kiano London size, 52 to 60: chest, length and shoulder.",
    path: '/size-guide',
  },
  '/delivery': {
    title: 'Delivery: UK, Europe, Gulf and US — Kiano London',
    description: 'Tracked delivery from £3.95 in the UK, £12 Europe, £15 Gulf, £25 US. Sent in 2 working days.',
    path: '/delivery',
  },
  '/letters/confirmed': {
    title: 'The list — Kiano London',
    description: 'Your address is on the Kiano London list.',
    path: '/letters/confirmed',
  },
  '/account': {
    title: 'Account — Kiano London',
    description: 'Reservations placed with Kiano London.',
    path: '/account',
  },
  '/reservation': {
    title: 'An order — Kiano London',
    description: 'Find an order with its reference and the email you used at checkout.',
    path: '/reservation',
    robots: 'noindex, nofollow',
  },
  '/admin': {
    title: 'The ledger — Kiano London',
    description: 'A private reading of the house.',
    path: '/admin',
    robots: 'noindex, nofollow',
  },
  '/order/invoice': {
    title: 'A record of the cut — Kiano London',
    description: 'An invoice for a Kiano London reservation.',
    path: '/order/invoice',
    robots: 'noindex, nofollow',
  },
  '/order/card': {
    title: 'The house card — Kiano London',
    description: 'The card that sits in the box with the piece.',
    path: '/order/card',
    robots: 'noindex, nofollow',
  },
  '/sign-in': {
    title: 'Sign in — Kiano London',
    description: 'Sign in to see reservations placed with the atelier.',
    path: '/sign-in',
  },
  '/sign-up': {
    title: 'Open an account — Kiano London',
    description: 'Open a Kiano London account to keep reservations in one place.',
    path: '/sign-up',
  },
  '/checkout': {
    title: 'Checkout — Kiano London',
    description: 'Checkout. In stock, sent within 2 working days. Tracked delivery from £3.95.',
    path: '/checkout',
    image: '/images/cutting-room.jpg',
    imageAlt: 'Paper, shears, and cloth: the work of a thobe.',
  },
  '/order/confirmed': {
    title: 'The cut is reserved — Kiano London',
    description: 'Your order is confirmed. Sent from Manchester within 2 working days.',
    path: '/order/confirmed',
    image: '/images/cutting-room.jpg',
    imageAlt: 'Paper, shears, and cloth: the work of a thobe.',
  },
}

export function normalizePath(pathname: string) {
  const path = pathname.split('?')[0]?.replace(/\/$/, '') || '/'
  return path.startsWith('/') ? path : `/${path}`
}

export function getShareMeta(pathname: string): PageMeta {
  const path = normalizePath(pathname)

  if (path === '/') {
    const week = thisWeekShopPlate()
    const base = pages[path]!
    return {
      ...base,
      image: week.src,
      imageAlt: week.alt,
    }
  }

  if (path === '/stills') {
    const week = thisWeekPlate()
    const base = pages[path]!
    return {
      ...base,
      image: week.src,
      imageAlt: week.alt,
    }
  }

  if (path.startsWith('/sign-in')) return pages['/sign-in']!
  if (path.startsWith('/sign-up')) return pages['/sign-up']!
  if (path.startsWith('/admin')) return pages['/admin']!

  const productHit = path.match(/^\/(shop|collection)\/([^/]+)$/)
  if (productHit) {
    const product = getProduct(productHit[2])
    if (product) {
      return {
        title: `${product.name} Men's Thobe in ${product.colour} | Kiano London`,
        description: `Men's thobe in ${product.colour.toLowerCase()}, ${product.cloth.toLowerCase()}. Sizes 52–60, in stock. £79.`,
        path: productPath(product),
        image: product.image,
        imageAlt: product.imageAlt,
        robots: product.proof ? 'noindex, nofollow' : undefined,
      }
    }
  }

  const scentHit = path.match(/^\/scent\/([^/]+)$/)
  if (scentHit) {
    const scent = getScent(scentHit[1])
    if (scent) {
      return {
        title: `${scent.name}: The Scent — Kiano London`,
        // Mobile search results cut at ~100 characters, so the wear line is left out.
        description: `${scent.name}: ${scent.line} A Kiano London scent, coming soon.`,
        path: scentPath(scent),
        image: scent.image,
        imageAlt: scent.imageAlt,
      }
    }
  }

  return pages[path] ?? pages['/']!
}

export function isShareBot(userAgent: string) {
  return /facebookexternalhit|Facebot|meta-externalagent|meta-externalfetcher|Twitterbot|WhatsApp|Slackbot|TelegramBot|LinkedInBot|Pinterest|Discordbot|redditbot|SkypeUriPreview|vkShare|Notion|Embedly|Iframely|Snapchat/i.test(
    userAgent,
  )
}

function escapeHtml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function absolute(origin: string, path: string) {
  if (path.startsWith('http')) return path
  return `${origin}${path.startsWith('/') ? path : `/${path}`}`
}

export function renderShareDocument(origin: string, pathname: string) {
  const meta = getShareMeta(pathname)
  const url = absolute(origin, meta.path)
  const image = absolute(origin, meta.image ?? defaultImage)
  const imageAlt = meta.imageAlt ?? defaultAlt
  const title = escapeHtml(meta.title)
  const description = escapeHtml(meta.description)
  const imageEsc = escapeHtml(image)
  const urlEsc = escapeHtml(url)
  const altEsc = escapeHtml(imageAlt)

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>${title}</title>
    <meta name="description" content="${description}" />
    ${meta.robots ? `<meta name="robots" content="${escapeHtml(meta.robots)}" />` : ''}
    <link rel="canonical" href="${urlEsc}" />
    <meta property="og:locale" content="en_GB" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Kiano London" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:url" content="${urlEsc}" />
    <meta property="og:image" content="${imageEsc}" />
    <meta property="og:image:alt" content="${altEsc}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${title}" />
    <meta name="twitter:description" content="${description}" />
    <meta name="twitter:image" content="${imageEsc}" />
    <meta http-equiv="refresh" content="0;url=${urlEsc}" />
  </head>
  <body>
    <p><a href="${urlEsc}">${title}</a></p>
  </body>
</html>`
}
