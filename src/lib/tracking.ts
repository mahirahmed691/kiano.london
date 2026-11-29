/**
 * A tracking page for the carriers that publish a link format (royalmail.com
 * "Linking to our website", checked Nov 2026). Others: paste the link by hand.
 */
export function trackingLinkFor(carrier: string, code: string) {
  const number = code.replace(/\s+/g, '')
  if (!number) return ''
  if (/royal\s*mail/i.test(carrier)) {
    return `https://www.royalmail.com/portal/rm/track?trackNumber=${encodeURIComponent(number)}`
  }
  if (/parcel\s*force/i.test(carrier)) {
    return `https://www.parcelforce.com/portal/pw/track?trackNumber=${encodeURIComponent(number)}`
  }
  return ''
}
