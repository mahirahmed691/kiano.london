import { getProduct, thobeSizes } from '../src/data/products.js'
import { withDb } from './_lib/db.js'
import { merchantFeed, type StockByProduct } from '../src/lib/merchant-feed.js'

/** Google Merchant Center feed (/api/merchant-feed): every piece and size, with live stock. */
async function getFeed(): Promise<Response> {
  try {
    const sql = await withDb()
    const rows = (await sql`SELECT product_id, size, quantity FROM inventory`) as {
      product_id: string
      size: number
      quantity: number
    }[]
    const stock: StockByProduct = {}
    for (const row of rows) (stock[row.product_id] ??= {})[String(row.size)] = row.quantity
    return new Response(merchantFeed(stock), {
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        // Google fetches daily; an hour's cache keeps stock close to live.
        'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=600',
      },
    })
  } catch (caught) {
    console.error(caught)
    return new Response('Feed unavailable', { status: 503 })
  }
}

export async function GET(request: Request) {
  if (new URL(request.url).searchParams.get('section') === 'feed') return getFeed()
  const productId = new URL(request.url).searchParams.get('product_id') ?? ''
  if (!getProduct(productId)) {
    return Response.json({ error: 'This piece is not in the collection.' }, { status: 404 })
  }

  try {
    const sql = await withDb()
    const rows = (await sql`
      SELECT size, quantity
      FROM inventory
      WHERE product_id = ${productId}
    `) as { size: number; quantity: number }[]

    const sizes: Record<string, number> = {}
    for (const size of thobeSizes) sizes[String(size)] = 0
    for (const row of rows) sizes[String(row.size)] = row.quantity

    return Response.json({ productId, sizes })
  } catch (caught) {
    console.error(caught)
    return Response.json({ error: 'Stock could not be loaded. Please try again.' }, { status: 503 })
  }
}
