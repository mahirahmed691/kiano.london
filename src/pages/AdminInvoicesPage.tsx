import { LedgerInvoices } from '@/components/admin/LedgerInvoices'
import { LedgerOrders } from '@/components/admin/LedgerOrders'
import { Display } from '@/components/ui/Heading'
import { AdminHelp } from '@/components/admin/AdminHelp'

export function AdminInvoicesPage() {
  return (
    <>
      <Display as="h1" className="mt-8 text-5xl md:text-6xl">Invoices</Display>
      <AdminHelp>
        Written when Stripe marks a session paid. Open one for the tax invoice, or print the book.
        Not a Making Tax Digital suite.
      </AdminHelp>
      <LedgerInvoices />
      <LedgerOrders />
    </>
  )
}
