/**
 * Guards the responsive image pipeline (scripts/optimise-images.py → <Img>).
 * Run: npm test (Node 22+, no install).
 */
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'

const root = join(import.meta.dirname, '..')
const manifest: Record<string, { width: number; height: number; avif: number[]; webp: number[]; png: number[] }> =
  JSON.parse(readFileSync(join(root, 'src/data/image-manifest.json'), 'utf8'))

const stem = (src: string) => src.slice(src.lastIndexOf('/') + 1).replace(/\.[^.]+$/, '')

test('every variant the manifest promises is on disk', () => {
  for (const [src, entry] of Object.entries(manifest)) {
    assert.ok(existsSync(join(root, 'public', src)), `source missing: ${src}`)
    assert.ok(entry.width > 0 && entry.height > 0, `no intrinsic size: ${src}`)
    for (const w of entry.webp) {
      assert.ok(existsSync(join(root, `public/images/opt/${stem(src)}-${w}.webp`)), `${src} @ ${w}w webp`)
    }
    assert.deepEqual(entry.avif, entry.webp, `${src}: avif and webp widths differ`)
    for (const w of entry.avif) {
      assert.ok(existsSync(join(root, `public/images/opt/${stem(src)}-${w}.avif`)), `${src} @ ${w}w avif`)
    }
    for (const w of entry.png) {
      assert.ok(existsSync(join(root, `public/images/opt/${stem(src)}-${w}.png`)), `${src} @ ${w}w png`)
    }
  }
})

test('every photograph in public/images has variants (run scripts/optimise-images.py)', () => {
  const dir = join(root, 'public/images')
  const sources = readdirSync(dir).filter(
    (f) => /\.(jpe?g|png)$/i.test(f) && f !== 'og.jpg' && statSync(join(dir, f)).isFile(),
  )
  for (const file of sources) {
    assert.ok(manifest[`/images/${file}`], `not optimised: /images/${file}`)
  }
})

test('no raw <img> in site components (use <Img> for size, format and layout)', () => {
  // Admin screens, the zoom viewer (needs the full original) and email HTML are exempt.
  const exempt = [
    'src/components/admin/',
    'src/components/product/ClothZoom.tsx',
    'src/components/ui/Img.tsx',
    'src/lib/campaign-letter.ts',
  ]
  const walk = (dir: string): string[] =>
    readdirSync(join(root, dir), { withFileTypes: true }).flatMap((d) =>
      d.isDirectory() ? walk(`${dir}/${d.name}`) : [`${dir}/${d.name}`],
    )
  const offenders = walk('src')
    .filter((f) => /\.tsx$/.test(f) && !exempt.some((e) => f.startsWith(e)))
    .filter((f) => /<img[\s>]/.test(readFileSync(join(root, f), 'utf8')))
  assert.deepEqual(offenders, [])
})
