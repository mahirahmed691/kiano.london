import { AppointmentDiary } from '@/components/admin/AppointmentDiary'
import { useDiary } from '@/components/admin/ledger-state'
import { Display } from '@/components/ui/Heading'
import { AdminHelp } from '@/components/admin/AdminHelp'

export function AdminDiaryPage() {
  const { appointments, error, keepLetter } = useDiary()

  return (
    <>
      <Display as="h1" className="mt-8 text-5xl md:text-6xl">Messages</Display>
      <AdminHelp>
        <p>
          Three kinds of message arrive from the site: <strong>fitting visits</strong> (book a
          date), <strong>size alerts</strong> (tell them when a sold-out size is back) and
          <strong> return requests</strong> (approve or decline; approving is not a refund, refund
          in Stripe once the piece is back).
        </p>
        <p className="mt-2">
          Each one shows what the customer currently sees on their account. A note you add is shown
          to them too.
        </p>
      </AdminHelp>
      {error ? (
        <p className="mt-6 text-[15px] font-light text-ink" role="alert">
          {error}
        </p>
      ) : null}
      <AppointmentDiary appointments={appointments} onKeep={keepLetter} />
    </>
  )
}
