/**
 * Shipping and returns for Product JSON-LD (schema.org Offer), so Google can show
 * delivery cost and returns in results and Merchant listings stop warning.
 *
 * Read from the same data checkout charges and the returns page states, so the
 * structured data cannot drift from what a customer actually pays.
 * Used by the build-time static pages and the live product page.
 */
import { deliveryOptions, shippingCountries } from '../data/shipping.js'
import { returnWindowDays } from '../data/policies.js'

/** Made to order: "Sent within 10 working days" (data/products.ts leadTime). */
const HANDLING_MAX_DAYS = 10

/** "2–3 working days once sent" → [2, 3]; "next working day once sent" → [1, 1]. */
export function transitDays(days: string): [number, number] {
  const range = days.match(/(\d+)\s*[–-]\s*(\d+)/)
  if (range) return [Number(range[1]), Number(range[2])]
  if (/next/i.test(days)) return [1, 1]
  const single = days.match(/(\d+)/)
  if (single) return [Number(single[1]), Number(single[1])]
  throw new Error(`offer-policies: cannot read transit days from "${days}"`)
}

const dayRange = (min: number, max: number) => ({
  '@type': 'QuantitativeValue',
  minValue: min,
  maxValue: max,
  unitCode: 'DAY',
})

/** One entry per delivery option, grouped by the countries it serves. */
export function shippingDetails() {
  const groups = new Map<string, { countries: string[]; pence: number; days: string }>()
  for (const { code } of shippingCountries) {
    for (const option of deliveryOptions(code)) {
      const key = `${option.id}`
      const group = groups.get(key) ?? { countries: [], pence: option.pence, days: option.days }
      group.countries.push(code)
      groups.set(key, group)
    }
  }
  return [...groups.values()].map(({ countries, pence, days }) => {
    const [min, max] = transitDays(days)
    return {
      '@type': 'OfferShippingDetails',
      shippingRate: { '@type': 'MonetaryAmount', value: (pence / 100).toFixed(2), currency: 'GBP' },
      shippingDestination: countries.map((addressCountry) => ({ '@type': 'DefinedRegion', addressCountry })),
      deliveryTime: {
        '@type': 'ShippingDeliveryTime',
        handlingTime: dayRange(1, HANDLING_MAX_DAYS),
        transitTime: dayRange(min, max),
      },
    }
  })
}

/** UK returns are free; elsewhere the customer arranges and pays (data/policies.ts). */
export function returnPolicies() {
  const base = {
    '@type': 'MerchantReturnPolicy',
    returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
    merchantReturnDays: returnWindowDays,
    returnMethod: 'https://schema.org/ReturnByMail',
  }
  return [
    { ...base, applicableCountry: 'GB', returnFees: 'https://schema.org/FreeReturn' },
    {
      ...base,
      applicableCountry: shippingCountries.map((c) => c.code).filter((c) => c !== 'GB'),
      returnFees: 'https://schema.org/ReturnFeesCustomerResponsibility',
    },
  ]
}

export function offerPolicies() {
  return { shippingDetails: shippingDetails(), hasMerchantReturnPolicy: returnPolicies() }
}
