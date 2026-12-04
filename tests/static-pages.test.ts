/**
 * Build-time HTML for crawlers without JavaScript. Run: npm test (Node 22+, no install).
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'

import { fileFor, renderStaticPage, staticRoutes } from '../src/lib/static-pages.ts'

const root = join(import.meta.dirname, '..')
const indexHtml = readFileSync(join(root, 'index.html'), 'utf8')
const routes = staticRoutes(readFileSync(join(root, 'public/sitemap.xml'), 'utf8'))
const builtAt = '2026-12-04T17:00:00.000Z'

test('routes come from the sitemap, canonical only', () => {
  assert.ok(routes.includes('/'))
  assert.ok(routes.includes('/shop'))
  assert.ok(routes.includes('/shop/urban-emirati-black'))
  assert.equal(new Set(routes.map(fileFor)).size, routes.length)
})

test('every page has its own title, canonical, h1 and schema', () => {
  const titles = new Set<string>()
  for (const route of routes) {
    const html = renderStaticPage(indexHtml, route, builtAt)
    const title = html.match(/<title>([^<]*)<\/title>/)?.[1]
    assert.ok(title, route)
    titles.add(title)
    assert.match(html, new RegExp(`<link rel="canonical" href="https://www.kiano.london${route === '/' ? '/' : route}"`))
    assert.equal(html.match(/<h1>/g)?.length, 1, `${route}: one h1`)
    const ld = html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)?.[1]
    assert.ok(ld, `${route}: JSON-LD`)
    const graph = JSON.parse(ld)['@graph'] as { '@type': string; dateModified?: string }[]
    assert.equal(graph.find((n) => n['@type'] === 'WebPage')?.dateModified, builtAt)
  }
  assert.equal(titles.size, routes.length, 'titles are unique')
})

test('product pages carry a Product with a GBP offer', () => {
  const html = renderStaticPage(indexHtml, '/shop/urban-emirati-black', builtAt)
  const ld = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)![1]!)
  const product = ld['@graph'].find((n: { '@type': string }) => n['@type'] === 'Product')
  assert.equal(product.offers.priceCurrency, 'GBP')
  assert.equal(product.offers.price, '79.00')
  assert.match(html, /<h1>Urban Emirati in Black<\/h1>/)
})

test('the static copy is hidden whenever JavaScript runs', () => {
  assert.match(indexHtml, /root\.classList\.add\('kl-js'\)/)
  assert.match(indexHtml, /\.kl-js \.kl-static \{ display: none; \}/)
  // The class must be set before #root is parsed.
  assert.ok(indexHtml.indexOf("classList.add('kl-js')") < indexHtml.indexOf('<div id="root">'))
})

test('titles are 30–60 characters and descriptions 70–100 on every indexable page', async () => {
  const { getShareMeta } = await import('../src/lib/share.ts')
  const problems: string[] = []
  // 100, not Google's desktop 160: mobile results and Kestrel's mobile preview cut off after ~100 characters.
  for (const route of routes) {
    const { title, description } = getShareMeta(route)
    if (title.length < 30 || title.length > 60) problems.push(`${route} title ${title.length}: ${title}`)
    if (description.length < 70 || description.length > 100)
      problems.push(`${route} description ${description.length}`)
  }
  assert.deepEqual(problems, [])
})

test('product offers carry shipping and returns that match checkout', async () => {
  const { shippingCountries, deliveryOptions } = await import('../src/data/shipping.ts')
  const { transitDays } = await import('../src/lib/offer-policies.ts')
  assert.deepEqual(transitDays('2–3 working days once sent'), [2, 3])
  assert.deepEqual(transitDays('next working day once sent'), [1, 1])

  const html = renderStaticPage(indexHtml, '/shop/urban-emirati-black', builtAt)
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]!))
  const nodes = blocks.flatMap((b) => [b, ...(b['@graph'] ?? [])])
  const offer = nodes.find((n) => n['@type'] === 'Product')?.offers
  assert.ok(offer, 'product offer')

  // Every country checkout ships to has every option it is offered, at the price it is charged.
  for (const { code } of shippingCountries) {
    for (const option of deliveryOptions(code)) {
      const hit = offer.shippingDetails.find(
        (d: any) =>
          d.shippingRate.value === (option.pence / 100).toFixed(2) &&
          d.shippingDestination.some((r: any) => r.addressCountry === code),
      )
      assert.ok(hit, `${code} ${option.id}`)
    }
  }
  const uk = offer.hasMerchantReturnPolicy.find((p: any) => p.applicableCountry === 'GB')
  assert.equal(uk.merchantReturnDays, 14)
  assert.equal(uk.returnFees, 'https://schema.org/FreeReturn')
})

test('the CSP pins every inline script in index.html by hash', async () => {
  const { createHash } = await import('node:crypto')
  const vercel = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'))
  const csp: string = vercel.headers
    .flatMap((h: any) => h.headers)
    .find((h: any) => /^Content-Security-Policy/.test(h.key)).value
  const inline = [...indexHtml.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g)].filter(
    (m) => !/ld\+json/.test(m[1]!),
  )
  assert.ok(inline.length > 0)
  for (const m of inline) {
    const hash = createHash('sha256').update(m[2]!).digest('base64')
    assert.ok(csp.includes(`'sha256-${hash}'`), `inline script not in CSP: update vercel.json with 'sha256-${hash}'`)
  }
})

test('every sitemap URL is its own canonical page (no duplicates or redirects listed)', () => {
  const sitemap = readFileSync(join(root, 'public/sitemap.xml'), 'utf8')
  const listed = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]!).pathname)
  assert.deepEqual(
    listed.filter((p) => !routes.includes(p)),
    [],
    'listed in the sitemap but not canonical: remove them, or redirect them in vercel.json',
  )
})
