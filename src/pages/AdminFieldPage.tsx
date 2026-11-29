import { CompetitorField } from '@/components/admin/CompetitorField'
import { CompetitorNoteForm } from '@/components/admin/CompetitorNoteForm'
import { useCompetitorNotes } from '@/components/admin/ledger-state'
import { Display } from '@/components/ui/Heading'
import { AdminHelp } from '@/components/admin/AdminHelp'

export function AdminFieldPage() {
  const { notes, keepNote } = useCompetitorNotes()

  return (
    <>
      <Display as="h1" className="mt-8 text-5xl md:text-6xl">Competitors</Display>
      <AdminHelp>
        The field is a reading, not a shop window. Marks sit as lockups; pounds sit beside
        them.
      </AdminHelp>
      <CompetitorField notes={notes} />
      <CompetitorNoteForm onSaved={keepNote} />
    </>
  )
}
