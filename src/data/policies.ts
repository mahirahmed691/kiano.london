import { shippingCountries } from './shipping.js'

/** The terms the house keeps. The trust bar, product pages, returns and delivery all read from here. */

export const returnWindowDays = 14

export const deliveryCountries = shippingCountries.map((country) => country.name)

export const trustPoints = [
  { title: 'Tracked delivery', detail: 'From £3.95 in the UK. Shown before you pay.' },
  { title: '14-day returns', detail: 'Free return postage within the UK.' },
  { title: 'Secure checkout', detail: 'Card payments are handled by Stripe.' },
  { title: 'Made to order', detail: 'Made for you, sent within 10 working days (about two weeks).' },
  { title: 'Handmade', detail: 'Cut and sewn by hand in the UAE.' },
] as const

export const returnsSummary =
  'Tracked delivery, charged at checkout. Returns within 14 days of delivery: unworn, unwashed, with tags attached. Return postage is free within the UK. We do not offer exchanges.'

/** Product page: the delivery line above gives the charges. */
export const returnsShort =
  'Returns within 14 days of delivery: unworn, unwashed, with tags attached. Free return postage in the UK; no exchanges.'

export const returnsPolicy = [
  {
    title: 'Return window',
    body: `Tell us within ${returnWindowDays} days of delivery that you would like to return a piece, then send it back within ${returnWindowDays} days of telling us.`,
  },
  {
    title: 'Condition',
    body: 'Pieces must be unworn, unwashed, and with the tags attached, in the original garment bag and box with the house card.',
  },
  {
    title: 'How to return',
    body: 'Write to us with your order reference using the form below, or by email. We reply with how to send the piece back.',
  },
  {
    title: 'Return postage',
    body: 'Return postage within the UK is paid by Kiano London. From outside the UK, the return postage is yours to arrange and pay; please use a tracked service.',
  },
  {
    title: 'Exchanges',
    body: 'We do not offer exchanges. To change the size or colour, return the piece for a refund and place a new order.',
  },
  {
    title: 'Refunds',
    body: `Refunds are made to the card you paid with, within ${returnWindowDays} days of the piece reaching us. Delivery was free, so there is no delivery charge to refund.`,
  },
] as const

export const deliveryPolicy = [
  {
    title: 'Cost',
    body: 'Delivery is tracked and charged per order, shown before you pay. UK £3.95 (2–3 working days once sent) or £5.95 for the next working day. France, Germany and Italy £12. The UAE, Saudi Arabia, Kuwait, Qatar, Bahrain and Oman £15. The United States £25, with US duties paid by us.',
  },
  {
    title: 'Where we deliver',
    body: `${deliveryCountries.slice(0, -1).join(', ')} and ${deliveryCountries[deliveryCountries.length - 1]}.`,
  },
  {
    title: 'Dispatch',
    body: 'Each piece is made to order and sent from the UK within 10 working days of your order, about two weeks. We email you tracking when it is sent.',
  },
] as const
