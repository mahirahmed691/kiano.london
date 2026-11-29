import { VAT_REGISTERED } from '@/lib/vat'
import { LedgerPrices } from '@/components/admin/LedgerPrices'
import { Display } from '@/components/ui/Heading'
import { AdminHelp } from '@/components/admin/AdminHelp'

export function AdminPricesPage() {
  return (
    <>
      <div className="no-print">
        <Display as="h1" className="mt-8 text-5xl md:text-6xl">Prices</Display>
        <AdminHelp>
          The price a customer pays{VAT_REGISTERED ? ', VAT included' : ' (no VAT: the seller is not VAT-registered)'}.
          Prices are set in the site’s code (src/data/products.ts); this page shows them and
          can’t change them.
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
      <p className="mb-8 hidden font-display text-5xl font-light print:block">The line in sterling.</p>
      <LedgerPrices />
    </>
  )
}
