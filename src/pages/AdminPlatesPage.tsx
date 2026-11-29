import { LedgerPlates } from '@/components/admin/LedgerPlates'
import { Display } from '@/components/ui/Heading'
import { plateIntervalDays } from '@/data/instagram-plates'
import { AdminHelp } from '@/components/admin/AdminHelp'

export function AdminPlatesPage() {
  return (
    <>
      <Display as="h1" className="mt-8 text-5xl md:text-6xl">Instagram plan</Display>
      <AdminHelp>
        One post a week, in this order, with captions already written. The same images are
        public on the site’s lookbook (/stills). Post from here so the feed and the site match.
      </AdminHelp>
      <p className="mt-4 text-[13px] font-light text-ink-soft">
        Cadence: every {plateIntervalDays} days. Captions are already written.
      </p>
      <LedgerPlates />
    </>
  )
}
