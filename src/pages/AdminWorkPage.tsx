import { LedgerWork } from '@/components/admin/LedgerWork'
import { Display } from '@/components/ui/Heading'
import { AdminHelp } from '@/components/admin/AdminHelp'

export function AdminWorkPage() {
  return (
    <>
      <Display as="h1" className="mt-8 text-5xl md:text-6xl">Orders</Display>
      <AdminHelp>
        A paid cut moves from reserved, to held for cloth if the mill is late, to the table, to
        the house box, then leaves. The box address sits on the reservation. Name a week so the
        account is not blank. A reason is needed if a cut is held back. Print the house card for
        inside the box, the face for the address, or the table for every cut still here. Packed,
        and when it leaves, a letter is written. Name how it left when it goes.
      </AdminHelp>
      <LedgerWork />
    </>
  )
}
