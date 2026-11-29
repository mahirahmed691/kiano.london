import { LedgerWork } from '@/components/admin/LedgerWork'
import { Display } from '@/components/ui/Heading'
import { AdminHelp } from '@/components/admin/AdminHelp'

export function AdminWorkPage() {
  return (
    <>
      <Display as="h1" className="mt-8 text-5xl md:text-6xl">Orders</Display>
      <AdminHelp>
        <p>
          Each paid order moves <strong>To make → Being made → Packed, to send → Sent</strong>.
          “Waiting on cloth” is for when the fabric is late. The badge counts down the 10 working
          days we promise from payment; red means late.
        </p>
        <p className="mt-2">
          The customer is told automatically when an order is packed and when it is sent (with
          the tracking number). Moving an order back needs a reason, which the customer sees.
        </p>
        <p className="mt-2">
          Tick several orders to move them together or mark them sent in one go. Each customer
          still gets their own update.
        </p>
      </AdminHelp>
      <LedgerWork />
    </>
  )
}
