import { RestockLedger } from '@/components/admin/RestockLedger'
import { Display } from '@/components/ui/Heading'
import { AdminHelp } from '@/components/admin/AdminHelp'

export function AdminCutsPage() {
  return (
    <>
      <Display as="h1" className="mt-8 text-5xl md:text-6xl">Stock</Display>
      <AdminHelp>
        Set a size when cloth returns. Leave the field and it is kept. The shop reads
        these numbers; this page is the only place they are written. Print remaining cuts for the
        table.
      </AdminHelp>
      <RestockLedger />
    </>
  )
}
