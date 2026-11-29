import { LedgerList } from '@/components/admin/LedgerList'
import { Display } from '@/components/ui/Heading'
import { AdminHelp } from '@/components/admin/AdminHelp'

export function AdminListPage() {
  return (
    <>
      <div className="no-print">
        <Display as="h1" className="mt-8 text-5xl md:text-6xl">Mailing list</Display>
        <AdminHelp>
          Write to everyone who confirmed. Held rows are still waiting on the confirm letter;
          unsubscribed addresses are never written to.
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
      <p className="mb-8 hidden font-display text-5xl font-light print:block">The list.</p>
      <LedgerList />
    </>
  )
}
