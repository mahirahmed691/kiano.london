/**
 * The Netlify standby (docs/BACKUP-HOSTING.md) must behave like Vercel, or a
 * switch quietly drops redirects, headers or API routes. Run: npm test.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'

const root = join(import.meta.dirname, '..')
const vercel = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'))
const toml = readFileSync(join(root, 'netlify.toml'), 'utf8')
const apiMts = readFileSync(join(root, 'netlify/functions/api.mts'), 'utf8')

const netlifyRedirects = [...toml.matchAll(/\[\[redirects\]\]\s+from = "([^"]+)"\s+to = "([^"]+)"\s+status = (\d+)/g)].map(
  (m) => ({ from: m[1]!, to: m[2]!, status: Number(m[3]) }),
)

test('every Vercel redirect exists on Netlify, permanent, before the SPA fallback', () => {
  const fallback = netlifyRedirects.findIndex((r) => r.from === '/*')
  assert.ok(fallback > 0, 'SPA fallback missing')
  for (const r of vercel.redirects.filter((r: any) => !r.has)) {
    const i = netlifyRedirects.findIndex((n) => n.from === r.source && n.to === r.destination)
    assert.ok(i >= 0, `netlify.toml is missing ${r.source} → ${r.destination}`)
    assert.ok(i < fallback, `${r.source} comes after the SPA fallback`)
    assert.equal(netlifyRedirects[i]!.status, r.permanent ? 301 : 302)
  }
})

test('the CSP is identical on both hosts', () => {
  const header = vercel.headers
    .flatMap((h: any) => h.headers)
    .find((h: any) => /^Content-Security-Policy/.test(h.key))
  const netlify = toml.match(new RegExp(`${header.key} = "([^"]+)"`))?.[1]
  assert.equal(netlify, header.value, `netlify.toml ${header.key} differs from vercel.json`)
})

test('every Vercel /api rewrite has the same alias in the Netlify function', () => {
  for (const r of vercel.rewrites.filter((r: any) => /^\/api\/[\w-]+$/.test(r.source))) {
    const name = r.source.replace('/api/', '')
    const dest = new URL(r.destination, 'https://x')
    const to = dest.pathname.replace('/api/', '')
    const alias = apiMts.match(new RegExp(`'?${name}'?: \\{ to: '${to}'(?:, params: \\{([^}]*)\\})? \\}`))
    assert.ok(alias, `api.mts has no alias ${name} → ${to}`)
    for (const [key, value] of dest.searchParams) {
      assert.match(alias[1] ?? '', new RegExp(`${key}: '${value}'`), `${name}: param ${key}=${value}`)
    }
  }
})
