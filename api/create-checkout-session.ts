import Stripe from 'stripe'
import { getProduct, productLineName, thobeSizes } from '../src/data/products.js'
import {
  parseCheckoutDetails,
  deliveryFor,
  asE164,
  type CheckoutDetails,
} from '../src/data/shipping.js'
import { clerkUserIdFrom } from './_lib/clerk.js'
import { assertStock, StockError } from './_lib/stock.js'

type BasketItem = {
  productId: string
  size: number
  quantity: number
}

function originFrom(request: Request) {
  const fromHeader = request.headers.get('origin')?.replace(/\/$/, '')
  if (fromHeader) return fromHeader
  const configured = process.env.SITE_URL?.replace(/\/$/, '')
  if (configured) return configured
  return new URL(request.url).origin
}

function stripeAddress(details: CheckoutDetails) {
  return {
    line1: details.line1,
    line2: details.line2 || undefined,
    city: details.city,
    state: details.region || undefined,
    postal_code: details.postalCode,
    country: details.country,
  }
}

async function upsertCustomer(stripe: Stripe, details: CheckoutDetails) {
  const existing = await stripe.customers.list({ email: details.email, limit: 1 })
  const phone = asE164(details.telephone, details.country)
  const payload: Stripe.CustomerCreateParams = {
    name: details.name,
    email: details.email,
    phone,
    address: stripeAddress(details),
    shipping: {
      name: details.name,
      phone,
      address: stripeAddress(details),
    },
    metadata: details.note ? { note: details.note } : undefined,
  }

  if (existing.data[0]) {
    return stripe.customers.update(existing.data[0].id, payload)
  }

  return stripe.customers.create(payload)
}

export async function POST(request: Request) {
  try {
    return await createSession(request)
  } catch (caught) {
    console.error(caught)
    return Response.json({ error: 'The payment page could not be opened.' }, { status: 500 })
  }
}

async function createSession(request: Request) {
  let body: { items?: BasketItem[]; details?: unknown; delivery?: unknown }
  try {
    body = (await request.json()) as { items?: BasketItem[]; details?: unknown; delivery?: unknown }
  } catch {
    return Response.json({ error: 'The bag could not be read.' }, { status: 400 })
  }

  const parsed = parseCheckoutDetails(body.details)
  if ('error' in parsed) {
    return Response.json({ error: parsed.error }, { status: 400 })
  }
  const details = parsed.details

  // Delivery is priced here, from the country, never from the browser's figure.
  const delivery = deliveryFor(details.country, typeof body.delivery === 'string' ? body.delivery : null)
  if (!delivery) {
    return Response.json({ error: 'We do not deliver to that country yet.' }, { status: 400 })
  }

  const items = body.items ?? []
  if (items.length === 0) {
    return Response.json({ error: 'The bag is empty.' }, { status: 400 })
  }

  const origin = originFrom(request)
  const allowed = new Set<number>(thobeSizes)
  const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = []
  const summary: string[] = []
  const stockLines: { productId: string; size: number; quantity: number }[] = []

  const catalog = items.map((item) => ({ item, product: getProduct(item.productId) }))
  const hasProof = catalog.some((line) => line.product?.proof)
  const hasGarment = catalog.some((line) => line.product && !line.product.proof)
  if (hasProof && process.env.TILL_PROOF_OPEN !== '1') {
    return Response.json({ error: 'A line in the bag is not valid.' }, { status: 400 })
  }
  if (hasProof && hasGarment) {
    return Response.json({ error: 'The proof is paid alone, at one pound.' }, { status: 400 })
  }

  for (const item of items) {
    const product = getProduct(item.productId)
    const quantity = Math.min(4, Math.max(1, Number(item.quantity) || 0))
    const size = Number(item.size)
    if (!product || quantity < 1 || !allowed.has(size)) {
      return Response.json({ error: 'A line in the bag is not valid.' }, { status: 400 })
    }

    const name = `${productLineName(product)} · ${size}`
    summary.push(`${name} × ${quantity}`)
    stockLines.push({ productId: product.id, size, quantity })

    const imageUrl = origin.startsWith('https') ? `${origin}${product.image}` : undefined

    lineItems.push({
      quantity,
      price_data: {
        currency: 'gbp',
        unit_amount: product.pricePence,
        product_data: {
          name,
          description: product.proof
            ? 'One pound to open the live till. Not a garment.'
            : `${product.colour}. ${product.cloth}. Made to order, sent within 10 working days.`,
          metadata: {
            product_id: product.id,
            size: String(size),
          },
          ...(imageUrl ? { images: [imageUrl] } : {}),
        },
      },
    })
  }

  try {
    await assertStock(stockLines)
  } catch (caught) {
    if (caught instanceof StockError) {
      return Response.json({ error: caught.message }, { status: 409 })
    }
    console.error(caught)
    return Response.json({ error: 'Remaining cuts could not be read.' }, { status: 503 })
  }

  const secret = process.env.STRIPE_SECRET_KEY
  if (!secret || secret === 'undefined') {
    return Response.json(
      { error: 'Payment could not be opened. Please contact us at atelier@kiano.london.' },
      { status: 503 },
    )
  }

  const clerkUserId = await clerkUserIdFrom(request)

  const stripe = new Stripe(secret)

  try {
    const customer = await upsertCustomer(stripe, details)
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      customer: customer.id,
      customer_update: {
        address: 'auto',
        name: 'auto',
        shipping: 'auto',
      },
      line_items: lineItems,
      success_url: `${origin}/order/confirmed?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/checkout?cancelled=1`,
      locale: 'en-GB',
      billing_address_collection: 'required',
      phone_number_collection: { enabled: true },
      shipping_address_collection: {
        // The address and price were settled on our checkout page; keep Stripe to that country.
        allowed_countries: [details.country as Stripe.Checkout.SessionCreateParams.ShippingAddressCollection.AllowedCountry],
      },
      shipping_options: [
        {
          shipping_rate_data: {
            display_name: hasProof ? 'Proof, not sent' : `${delivery.label} (${delivery.days})`,
            type: 'fixed_amount',
            fixed_amount: { amount: hasProof ? 0 : delivery.pence, currency: 'gbp' },
            metadata: { delivery: delivery.id },
          },
        },
      ],
      invoice_creation: { enabled: true },
      allow_promotion_codes: true,
      integration_identifier: 'kiano_bag_xhwpqelm',
      custom_text: {
        submit: {
          message: 'Made to order. Sent from the UK within 10 working days, with tracking.',
        },
        shipping_address: {
          message: 'Confirm where the finished piece should be sent.',
        },
      },
      client_reference_id: clerkUserId ?? undefined,
      metadata: {
        name: details.name,
        email: details.email,
        telephone: details.telephone,
        note: details.note,
        country: details.country,
        clerk_user_id: clerkUserId ?? '',
      },
      payment_intent_data: {
        description: `Kiano London. ${summary.join('; ')}`.slice(0, 1000),
        metadata: {
          note: details.note,
        },
      },
    })

    if (!session.url) {
      return Response.json({ error: 'Stripe did not return a payment page.' }, { status: 502 })
    }

    return Response.json({ url: session.url })
  } catch (caught) {
    console.error(caught)
    const connection =
      caught instanceof Error &&
      (caught.name === 'StripeConnectionError' || caught.message.includes('connection to Stripe'))
    return Response.json(
      {
        error: connection
          ? 'Payment could not be reached. Try again in a moment.'
          : 'Stripe could not open a payment page.',
      },
      { status: 502 },
    )
  }
}
