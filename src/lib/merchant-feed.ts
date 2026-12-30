/**
 * Google Merchant Center product feed (RSS 2.0 with the g: namespace).
 *
 * One item per colour and size, grouped by colour, with live stock from the
 * inventory table, so a sold-out size drops out of Shopping on the next fetch.
 * Served at /api/merchant-feed. Prices and delivery come from the same data
 * checkout charges, so the feed cannot drift from what a customer pays.
 */
import { jubbahs, productPath, thobeSizes, type Product } from '../data/products.js'
import { deliveryOptions } from '../data/shipping.js'
import { site } from '../data/site.js'
import { SITE_URL } from './static-pages.js'

/** size -> quantity, per product id. A missing size counts as sold out. */
export type StockByProduct = Record<string, Record<string, number>>

/** Google's "Apparel & Accessories > Clothing". */
const GOOGLE_CATEGORY = '1604'

const esc = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const abs = (path: string) => (path.startsWith('http') ? path : `${SITE_URL}${path}`)

const tag = (name: string, value: string | number) => `      <g:${name}>${esc(String(value))}</g:${name}>`

function items(product: Product, stock: Record<string, number>) {
  const images = [...new Set([product.image, ...product.gallery.map((g) => g.src)])].map(abs)
  const uk = deliveryOptions('GB')
  const colour = product.colour.toLowerCase()
  return thobeSizes.map((size) => {
    const quantity = stock[String(size)] ?? 0
    const lines = [
      tag('id', `${product.id}-${size}`),
      tag('item_group_id', product.id),
      // Shopping titles are matched against searches: say what it is, then colour and size.
      tag('title', `${site.fullName} ${product.name} Men's Thobe (Jubbah), ${product.colour}, Size ${size}`),
      tag('description', `${product.description} ${product.leadTime}`),
      tag('link', abs(productPath(product))),
      tag('image_link', images[0]!),
      ...images.slice(1, 10).map((src) => tag('additional_image_link', src)),
      tag('availability', quantity > 0 ? 'in_stock' : 'out_of_stock'),
      tag('price', `${(product.pricePence / 100).toFixed(2)} GBP`),
      tag('brand', site.fullName),
      tag('condition', 'new'),
      tag('identifier_exists', 'no'),
      tag('google_product_category', GOOGLE_CATEGORY),
      tag('product_type', `Menswear > Jubbah > ${product.name}`),
      tag('gender', 'male'),
      tag('age_group', 'adult'),
      tag('color', colour),
      tag('size', String(size)),
      tag('size_system', 'UK'),
      tag('material', 'cotton/viscose'),
      ...uk.map(
        (option) =>
          `      <g:shipping><g:country>GB</g:country><g:service>${esc(option.label)}</g:service><g:price>${(option.pence / 100).toFixed(2)} GBP</g:price></g:shipping>`,
      ),
    ]
    return `    <item>\n${lines.join('\n')}\n    </item>`
  })
}

export function merchantFeed(stock: StockByProduct) {
  const body = jubbahs.flatMap((product) => items(product, stock[product.id] ?? {}))
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">',
    '  <channel>',
    `    <title>${esc(site.fullName)}</title>`,
    `    <link>${SITE_URL}</link>`,
    `    <description>${esc(site.fullName)} product feed</description>`,
    ...body,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n')
}
