/**
 * Build-time HTML for crawlers that do not run JavaScript (GPTBot, ClaudeBot,
 * PerplexityBot, most SEO auditors). For each indexable route we write a copy of
 * index.html with that page's title, description, canonical, social tags,
 * JSON-LD and a plain reading of the page inside #root.
 *
 * React replaces #root on mount, so people never see it: the inline intro script
 * marks <html class="kl-js"> before #root is parsed, and CSS hides the static copy
 * only when that class is present. Without JS, it is the page.
 *
 * Pure (no DOM, no Vite), so `npm test` can exercise it. Called from vite.config.ts.
 */
import { getShareMeta, normalizePath } from './share.js'
import { getProduct, jubbahs, productLineName, productPath, type Product } from '../data/products.js'
import { site } from '../data/site.js'
import { offerPolicies } from './offer-policies.js'

export const SITE_URL = 'https://www.kiano.london'

const nav: [string, string][] = [
  ['/shop', 'Shop'],
  ['/collection', 'Collection'],
  ['/stills', 'Lookbook'],
  ['/story', 'Story'],
  ['/craftsmanship', 'How it is made'],
  ['/size-guide', 'Size guide'],
  ['/delivery', 'Delivery'],
  ['/returns', 'Returns'],
  ['/contact', 'Contact'],
]

function esc(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

const abs = (path: string) => (path.startsWith('http') ? path : `${SITE_URL}${path}`)

/** Paths from the sitemap that are their own canonical (duplicates and redirects are skipped). */
export function staticRoutes(sitemapXml: string) {
  const paths = [...sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) =>
    normalizePath(new URL(m[1]!).pathname),
  )
  return [...new Set(paths)].filter((path) => {
    const meta = getShareMeta(path)
    return normalizePath(meta.path) === path && !meta.robots?.includes('noindex')
  })
}

function productOf(path: string): Product | undefined {
  const hit = path.match(/^\/(shop|collection)\/([^/]+)$/)
  return hit ? getProduct(hit[2]) : undefined
}

function offer(product: Product) {
  return {
    '@type': 'Offer',
    url: abs(productPath(product)),
    priceCurrency: 'GBP',
    price: (product.pricePence / 100).toFixed(2),
    // Live stock is checked in the app; the static copy states the standing terms.
    availability: 'https://schema.org/InStock',
    itemCondition: 'https://schema.org/NewCondition',
    seller: { '@type': 'Organization', name: site.fullName },
    ...offerPolicies(),
  }
}

function productSchema(product: Product) {
  return {
    '@type': 'Product',
    '@id': `${abs(productPath(product))}#product`,
    name: productLineName(product),
    sku: product.id,
    image: [...new Set([product.image, ...product.gallery.map((g) => g.src)])].map(abs),
    description: product.description,
    color: product.colour,
    // Hidden search vocabulary: what the piece is called by the people looking for it.
    alternateName: [`Men's jubbah in ${product.colour}`, `Jubbah for men in ${product.colour}`, `Thobe-style jubbah in ${product.colour}`, `Jubba in ${product.colour}`],
    category: "Apparel & Accessories > Clothing > Men's Jubbah",
    audience: { '@type': 'PeopleAudience', suggestedGender: 'male', suggestedMinAge: 16 },
    material: product.composition,
    brand: { '@type': 'Brand', name: site.fullName },
    offers: offer(product),
  }
}

export function schemaFor(path: string, builtAt: string) {
  const meta = getShareMeta(path)
  const url = abs(meta.path)
  const organization = {
    '@type': 'Organization',
    '@id': `${SITE_URL}/#organization`,
    name: site.fullName,
    url: SITE_URL,
    email: site.email,
    logo: abs('/images/kiano-lockup-mark.png'),
    description: "London menswear house: men's jubbahs and modest menswear, handmade in the UAE, sent from Manchester.",
    knowsAbout: ["Men's jubbah", 'Jubba', 'Thobe', 'Kandura', 'Dishdasha', 'Modest menswear', 'Eid clothing for men', 'Islamic clothing for men'],
    address: { '@type': 'PostalAddress', addressLocality: site.city, addressCountry: 'GB' },
  }
  const graph: object[] = [
    organization,
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      url: SITE_URL,
      name: site.fullName,
      publisher: { '@id': organization['@id'] },
      inLanguage: 'en-GB',
    },
    {
      '@type': 'WebPage',
      '@id': `${url}#webpage`,
      url,
      name: meta.title,
      description: meta.description,
      isPartOf: { '@id': `${SITE_URL}/#website` },
      publisher: { '@id': organization['@id'] },
      author: { '@id': organization['@id'] },
      dateModified: builtAt,
      inLanguage: 'en-GB',
    },
  ]

  const product = productOf(path)
  if (product) graph.push(productSchema(product))
  if (path === '/' || path === '/shop') {
    graph.push({
      '@type': 'ItemList',
      name: 'The Urban Emirati',
      itemListElement: jubbahs.map((piece, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        url: abs(productPath(piece)),
        name: productLineName(piece),
      })),
    })
  }
  return { '@context': 'https://schema.org', '@graph': graph }
}

function pieceList() {
  return `<ul>${jubbahs
    .map(
      (piece) =>
        `<li><a href="${esc(productPath(piece))}">${esc(productLineName(piece))}</a>: ${esc(piece.price)}. ${esc(piece.cloth)}.</li>`,
    )
    .join('')}</ul>`
}

/** A plain reading of the page, for #root. */
export function bodyFor(path: string) {
  const meta = getShareMeta(path)
  const product = productOf(path)
  const parts: string[] = [
    `<nav aria-label="Main"><a href="/">${esc(site.fullName)}</a> · ${nav
      .map(([href, label]) => `<a href="${href}">${esc(label)}</a>`)
      .join(' · ')}</nav>`,
  ]

  if (product) {
    parts.push(
      `<h1>${esc(productLineName(product))}</h1>`,
      `<p>${esc(product.price)}. ${esc(product.leadTime)}</p>`,
      `<p>${esc(product.description)}</p>`,
      `<ul>${product.details.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>`,
      `<p>Sizes 52 to 60. <a href="/size-guide">Size guide</a>.</p>`,
      `<h2>Also in the line</h2>`,
      pieceList(),
    )
  } else {
    const heading = path === '/' ? `${site.fullName}: considered menswear` : meta.title.split(' — ')[0]!
    parts.push(`<h1>${esc(heading)}</h1>`, `<p>${esc(meta.description)}</p>`)
    if (path === '/' || path === '/shop' || path === '/collection') {
      parts.push(`<h2>The Urban Emirati</h2>`, pieceList())
    }
  }

  parts.push(`<p>${esc(site.tagline)} ${esc(site.hours)}. <a href="mailto:${site.email}">${site.email}</a></p>`)
  return `<main class="kl-static">${parts.join('\n')}</main>`
}

function replaceTag(html: string, pattern: RegExp, replacement: string) {
  if (!pattern.test(html)) throw new Error(`static-pages: index.html is missing ${pattern}`)
  return html.replace(pattern, replacement)
}

/** index.html, re-addressed to one route. */
export function renderStaticPage(indexHtml: string, path: string, builtAt: string) {
  const meta = getShareMeta(path)
  const url = esc(abs(meta.path))
  const title = esc(meta.title)
  const description = esc(meta.description)
  const image = esc(abs(meta.image ?? '/images/og.jpg'))
  const alt = esc(meta.imageAlt ?? `${site.fullName}.`)

  let html = indexHtml
  html = replaceTag(html, /<title>[^<]*<\/title>/, `<title>${title}</title>`)
  html = replaceTag(html, /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/, `<meta name="description" content="${description}" />`)
  html = replaceTag(html, /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/, `<link rel="canonical" href="${url}" />`)
  for (const [attr, key, value] of [
    ['property', 'og:title', title],
    ['property', 'og:description', description],
    ['property', 'og:url', url],
    ['property', 'og:image', image],
    ['property', 'og:image:alt', alt],
    ['name', 'twitter:title', title],
    ['name', 'twitter:description', description],
    ['name', 'twitter:image', image],
  ] as const) {
    const pattern = new RegExp(`<meta\\s+${attr}="${key}"\\s+content="[^"]*"\\s*/?>`)
    if (pattern.test(html)) html = html.replace(pattern, `<meta ${attr}="${key}" content="${value}" />`)
  }

  // JSON-LD sits inside #root too, so the app's own schema replaces it once React mounts.
  const ld = JSON.stringify(schemaFor(path, builtAt)).replaceAll('<', '\\u003c')
  html = replaceTag(
    html,
    /<div id="root"><\/div>/,
    `<div id="root">${bodyFor(path)}<script type="application/ld+json">${ld}</script></div>`,
  )
  return html
}

/** Output file for a route: / → index.html, /shop → shop/index.html. */
export function fileFor(path: string) {
  return path === '/' ? 'index.html' : `${path.slice(1)}/index.html`
}
