import { thisWeekPlate, thisWeekShopPlate } from './instagram-plates.js'
import { creedIntent, creedMotto, creedSpoken, creedWoven } from '../data/creed.js'
import { getProduct, productLineName, productPath } from '../data/products.js'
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
    title: 'Kiano London | Considered Menswear & Urban Emirati',
    description:
      'Kiano London makes considered menswear, handmade in the UAE and sent from the UK. Explore the Urban Emirati in stone grey, cream and black.',
    path: '/',
    image: '/images/jubbah-black.jpg',
    imageAlt: 'Urban Emirati in black, worn at full length.',
  },
  '/shop': {
    title: 'Shop the Urban Emirati — Kiano London',
    description: 'Shop the Urban Emirati in stone grey, cream and black. Cotton viscose mix, lightweight, handmade in the UAE. Sizes 52 to 60, made to order.',
    path: '/shop',
    image: '/images/jubbah-sand-02.jpg',
    imageAlt: 'Urban Emirati in cream, hem to the ankle.',
  },
  '/collection': {
    title: 'The Collection: Urban Emirati Garments — Kiano London',
    description:
      `Urban Emirati in stone grey, cream and black. Cotton viscose mix, lightweight. ${creedMotto}`,
    path: '/collection',
    image: '/images/jubbah-sand.jpg',
    imageAlt: 'Urban Emirati in cream, a modest column.',
  },
  '/scent': {
    title: 'The Scent: Mayfair, Bond Street, Kensington — Kiano London',
    description:
      'Mayfair, Bond Street and Kensington. The scent is coming. Arabian Oud, and eau de parfum. Not yet of the bag.',
    path: '/scent',
    image: '/images/scent-mayfair.jpg',
    imageAlt: 'Mayfair: a bottle of Kiano London, Arabian Oud, in still light.',
  },
  '/story': {
    title: 'Our Story: A London House of the Garment — Kiano London',
    description:
      `A London house of the garment. ${creedSpoken} ${creedMotto}`,
    path: '/story',
    image: '/images/look-lanesborough.jpg',
    imageAlt: 'A white thobe worn outside a stone building.',
  },
  '/stills': {
    title: 'Lookbook: The Urban Emirati, Worn — Kiano London',
    description:
      `One still a week. ${creedWoven} Urban Emirati, and the rooms of the house.`,
    path: '/stills',
    image: '/images/jubbah-black.jpg',
    imageAlt: 'Urban Emirati in black, worn at full length.',
  },
  '/craftsmanship': {
    title: 'Craftsmanship: Handmade in the UAE — Kiano London',
    description:
      `${creedSpoken} Cloth, pattern, stitch and finish. Cotton viscose mix, lightweight. How the column is built.`,
    path: '/craftsmanship',
    image: '/images/worsted-wool.jpg',
    imageAlt: 'A needle on charcoal cloth: the stitch that holds the column.',
  },
  '/craftsmanship-details': {
    title: 'The Making: Seam, Collar and Placket — Kiano London',
    description:
      'The seam, the neck, the concealed placket and the nape: how the column is built.',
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
    description: 'How Kiano London holds a name, an email and a reservation: what is kept, why, and your rights over it.',
    path: '/privacy',
  },
  '/terms': {
    title: 'Terms and Conditions of Sale — Kiano London',
    description: 'The terms on which a Kiano London piece is sold: price, delivery, cancellation, and your rights.',
    path: '/terms',
  },
  '/returns': {
    title: 'Returns: 14 Days, Free in the UK — Kiano London',
    description: 'Returns within 14 days of delivery. Free return postage within the UK. Unworn, unwashed, tags attached. No exchanges.',
    path: '/returns',
  },
  '/size-guide': {
    title: 'Size Guide: Sizes 52 to 60 — Kiano London',
    description: 'Garment measurements for every Kiano London size: chest, length and shoulder.',
    path: '/size-guide',
  },
  '/delivery': {
    title: 'Delivery: UK, Europe, Gulf and US — Kiano London',
    description: 'Tracked delivery from £3.95 in the UK, £12 to Europe, £15 to the Gulf, £25 to the US. Made to order, sent from the UK within 10 working days.',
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
    description: 'Checkout. Made to order, sent within 10 working days. Tracked delivery from £3.95.',
    path: '/checkout',
    image: '/images/cutting-room.jpg',
    imageAlt: 'Paper, shears, and cloth: the work of a thobe.',
  },
  '/order/confirmed': {
    title: 'The cut is reserved — Kiano London',
    description: 'Your order is confirmed. Made for you and sent within 10 working days.',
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
        title: `${productLineName(product)} — Kiano London`,
        description: `${productLineName(product)}. ${product.cloth}. Sizes 52 to 60, from the house block.`,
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
        // Search results cut at ~160 characters: drop the wear line when it would not fit.
        description: [`${scent.name}. ${scent.line} ${scent.wear} The scent is coming.`, `${scent.name}. ${scent.line} The scent is coming.`].find((d) => d.length <= 160)!,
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
