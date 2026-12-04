#!/usr/bin/env node
/**
 * Production smoke test for kiano.london. Node 22+, no dependencies.
 *
 *   node scripts/smoke.mjs [base-url]     (default https://www.kiano.london)
 *
 * Read-only: GET and HEAD requests only, nothing is written or ordered.
 * Run by .github/workflows/smoke.yml after each production deploy and daily.
 * Exits 1 with a list of failures; prints a summary either way.
 *
 * What it guards (each one has broken, or nearly broken, before launch):
 * - every sitemap page serves its own HTML: title, canonical, one h1, JSON-LD
 *   (on 4 Dec 2026 every page served the home shell after a partial merge)
 * - descriptions fit mobile search previews (70–100 characters)
 * - product offers carry price, shipping and returns
 * - robots.txt, sitemap, favicon and touch icon are real files, not the SPA
 * - security headers, including the CSP (report-only for now)
 * - old product URLs still redirect; the API and database answer
 */
const BASE = (process.argv[2] || process.env.SMOKE_BASE_URL || 'https://www.kiano.london').replace(/\/$/, '')
const SLOW_MS = 3000
const failures = []
const warnings = []
const fail = (msg) => failures.push(msg)
const warn = (msg) => warnings.push(msg)

async function get(path, init = {}) {
  const url = path.startsWith('http') ? path : BASE + path
  const started = Date.now()
  let lastError
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, {
        redirect: 'manual',
        headers: { 'user-agent': 'kiano-smoke/1 (+github actions)' },
        signal: AbortSignal.timeout(15000),
        ...init,
      })
      const body = init.method === 'HEAD' ? '' : await res.text()
      const ms = Date.now() - started
      if (ms > SLOW_MS) warn(`${path} took ${ms} ms`)
      return { res, body, ms }
    } catch (error) {
      lastError = error
      await new Promise((r) => setTimeout(r, 1000 * attempt))
    }
  }
  fail(`${path}: request failed (${lastError?.message ?? lastError})`)
  return null
}

const attr = (html, re) => html.match(re)?.[1] ?? ''
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')

function jsonLdNodes(html) {
  const nodes = []
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try {
      const data = JSON.parse(m[1])
      for (const item of Array.isArray(data) ? data : [data]) nodes.push(item, ...(item['@graph'] ?? []))
    } catch {
      return null
    }
  }
  return nodes
}

async function checkPages() {
  const sitemap = await get('/sitemap.xml')
  if (!sitemap) return
  if (sitemap.res.status !== 200) return fail(`/sitemap.xml: status ${sitemap.res.status}`)
  const paths = [...sitemap.body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname)
  if (paths.length < 10) fail(`/sitemap.xml: only ${paths.length} URLs`)
  if (new Set(paths).size !== paths.length) fail('/sitemap.xml: duplicate URLs')

  const titles = new Map()
  for (const path of paths) {
    const page = await get(path)
    if (!page) continue
    const { res, body } = page
    if (res.status !== 200) {
      fail(`${path}: status ${res.status}`)
      continue
    }
    const title = decode(attr(body, /<title>([^<]*)<\/title>/))
    const description = decode(attr(body, /<meta name="description" content="([^"]*)"/))
    const canonical = attr(body, /<link rel="canonical" href="([^"]*)"/)
    const h1s = (body.match(/<h1[\s>]/g) ?? []).length

    if (!title) fail(`${path}: no <title>`)
    else if (titles.has(title)) fail(`${path}: same title as ${titles.get(title)} ("${title}") — serving the shell?`)
    else titles.set(title, path)
    if (title.length < 30 || title.length > 60) fail(`${path}: title ${title.length} chars (30–60)`)
    if (description.length < 70 || description.length > 100) fail(`${path}: description ${description.length} chars (70–100)`)
    try {
      if (new URL(canonical).pathname !== path) fail(`${path}: canonical points at ${canonical}`)
    } catch {
      fail(`${path}: missing canonical`)
    }
    if (h1s !== 1) fail(`${path}: ${h1s} <h1> in the HTML (want 1)`)

    const nodes = jsonLdNodes(body)
    if (nodes === null) fail(`${path}: JSON-LD does not parse`)
    else if (nodes.length === 0) fail(`${path}: no JSON-LD`)
    else if (/^\/shop\/[^/]+$/.test(path)) {
      const offer = nodes.find((n) => n['@type'] === 'Product')?.offers
      if (!offer) fail(`${path}: no Product offer`)
      else {
        if (!(Number(offer.price) > 0) || offer.priceCurrency !== 'GBP') fail(`${path}: offer price ${offer.price} ${offer.priceCurrency}`)
        if (!offer.shippingDetails?.length) fail(`${path}: offer has no shippingDetails`)
        if (!offer.hasMerchantReturnPolicy) fail(`${path}: offer has no return policy`)
      }
    }
  }
  return paths.length
}

async function checkFiles() {
  const files = [
    ['/robots.txt', /^text\/plain/],
    ['/favicon.ico', /icon/],
    ['/favicon.svg', /svg/],
    ['/apple-touch-icon.png', /^image\/png/],
    ['/manifest.webmanifest', /manifest|json/],
    ['/.well-known/apple-app-site-association', /json/],
    ['/.well-known/assetlinks.json', /json/],
  ]
  for (const [path, type] of files) {
    const r = await get(path)
    if (!r) continue
    const ct = r.res.headers.get('content-type') ?? ''
    if (r.res.status !== 200) fail(`${path}: status ${r.res.status}`)
    else if (!type.test(ct)) fail(`${path}: content-type "${ct}" — falling through to the SPA?`)
  }
  const robots = await get('/robots.txt')
  if (robots && /^Disallow:\s*\/\s*$/m.test(robots.body)) fail('/robots.txt blocks the whole site')
  if (robots && !/^Sitemap:/im.test(robots.body)) fail('/robots.txt has no Sitemap line')
}

async function checkHeaders() {
  const r = await get('/')
  if (!r) return
  const h = r.res.headers
  for (const name of ['strict-transport-security', 'x-content-type-options', 'x-frame-options', 'referrer-policy']) {
    if (!h.get(name)) fail(`/: missing ${name} header`)
  }
  const csp = h.get('content-security-policy') ?? h.get('content-security-policy-report-only')
  if (!csp) fail('/: no Content-Security-Policy (enforced or report-only)')
  else if (!/report-uri \/api\/client-error/.test(csp)) warn('/: CSP has no report-uri; violations will not be logged')
}

async function checkRedirectsAndApi() {
  for (const [from, to] of [
    ['/shop/jubbah-black', '/shop/urban-emirati-black'],
    ['/shop/jubbah-sand', '/shop/urban-emirati-cream'],
    ['/shop/jubbah-charcoal', '/shop/urban-emirati-stone-grey'],
    ['/collection/jubbah-black', '/shop/urban-emirati-black'],
    ['/collection/urban-emirati-cream', '/shop/urban-emirati-cream'],
  ]) {
    const r = await get(from)
    if (!r) continue
    const location = r.res.headers.get('location') ?? ''
    if (![301, 308].includes(r.res.status) || !location.endsWith(to)) fail(`${from}: expected permanent redirect to ${to}, got ${r.res.status} ${location}`)
  }
  const apex = await get('https://kiano.london/')
  if (apex && (![301, 308].includes(apex.res.status) || !(apex.res.headers.get('location') ?? '').startsWith('https://www.kiano.london'))) {
    fail(`https://kiano.london/: expected redirect to www, got ${apex.res.status}`)
  }
  // Read-only API probe: functions are up and the database answers.
  const inv = await get('/api/inventory?product_id=jubbah-black')
  if (inv) {
    if (inv.res.status !== 200) fail(`/api/inventory: status ${inv.res.status} (functions or database down?)`)
    else {
      try {
        const data = JSON.parse(inv.body)
        if (!data.sizes) fail('/api/inventory: no sizes in the response')
      } catch {
        fail('/api/inventory: response is not JSON')
      }
    }
  }
}

const started = Date.now()
const pages = await checkPages()
await checkFiles()
await checkHeaders()
await checkRedirectsAndApi()
const apexIsCustomBase = !BASE.endsWith('www.kiano.london')
if (apexIsCustomBase) warn(`ran against ${BASE}; the apex redirect check always uses kiano.london`)

console.log(`Smoke test of ${BASE}: ${pages ?? 0} sitemap pages, ${((Date.now() - started) / 1000).toFixed(1)} s`)
for (const w of warnings) console.log(`warning: ${w}`)
if (failures.length) {
  console.log(`\n${failures.length} failure(s):`)
  for (const f of failures) console.log(`- ${f}`)
  if (process.env.GITHUB_STEP_SUMMARY) {
    const { appendFileSync } = await import('node:fs')
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Smoke test failed: ${BASE}\n\n${failures.map((f) => `- ${f}`).join('\n')}\n`)
  }
  process.exit(1)
}
console.log('All checks passed.')
if (process.env.GITHUB_STEP_SUMMARY) {
  const { appendFileSync } = await import('node:fs')
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Smoke test passed: ${BASE}\n\n${pages} pages, ${warnings.length} warning(s).\n`)
}
