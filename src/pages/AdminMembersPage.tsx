import { LedgerMembers } from '@/components/admin/LedgerMembers'
import { Display } from '@/components/ui/Heading'
import { AdminHelp } from '@/components/admin/AdminHelp'

export function AdminMembersPage() {
  return (
    <>
      <div className="no-print">
        <Display as="h1" className="mt-8 text-5xl md:text-6xl">Customers</Display>
        <AdminHelp>
          Everyone who has an account or has paid for an order, including guest checkouts,
          matched by email. Spend is after refunds. “Orders” opens their orders.
        </AdminHelp>
        <p className="mt-8">
          <button
            type="button"
            onClick={() => window.print()}
            className="text-[11px] uppercase tracking-[0.22em] text-stone transition-opacity hover:opacity-70"
          >
            Print
          </button>
        </p>
      </div>
      <p className="mb-8 hidden font-display text-5xl font-light print:block">Customers</p>
      <LedgerMembers />
    </>
  )
}
