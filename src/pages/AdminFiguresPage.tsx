import { VAT_REGISTERED } from '@/lib/vat'
import { LedgerTill } from '@/components/admin/LedgerTill'
import { Display } from '@/components/ui/Heading'
import { AdminHelp } from '@/components/admin/AdminHelp'

export function AdminFiguresPage() {
  return (
    <>
      <div className="no-print">
        <Display as="h1" className="mt-8 text-5xl md:text-6xl">Sales</Display>
        <AdminHelp>
          Paid orders only, shown after refunds. {VAT_REGISTERED
            ? 'Takings include VAT; “before VAT” is the figure for your accounts.'
            : 'No VAT is charged: the seller is not VAT-registered.'}{' '}
          Weeks run Monday to Sunday.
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
      <p className="mb-8 hidden font-display text-5xl font-light print:block">Sales</p>
      <LedgerTill />
    </>
  )
}
