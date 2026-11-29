/**
 * Logic the admin and customer emails depend on. Run: npm test (Node 22+, no install).
 * Expected dates are worked out by hand from the calendar, not from the code.
 */
import assert from 'node:assert/strict'
import test from 'node:test'

import {
  dueCopy,
  dueDay,
  londonDay,
  urgencyOf,
  workingDaysUntil,
} from '../src/lib/admin-today.ts'
import { poundsCell, toCsvRows } from '../src/lib/csv.ts'
import { trackingLinkFor } from '../src/lib/tracking.ts'

const at = (iso: string) => new Date(iso)

test('due date: 10 working days from payment, weekends skipped', () => {
  // Mon 30 Nov 2026 -> Tue 1..Fri 4 (4), Mon 7..Fri 11 (9), Mon 14 (10)
  assert.equal(dueDay(at('2026-11-30T10:00:00Z')), '2026-12-14')
  // Paid on a Saturday counts from the next working day
  assert.equal(dueDay(at('2026-12-05T10:00:00Z')), '2026-12-18')
})

test('due date: Christmas and New Year bank holidays are skipped', () => {
  // Fri 18 Dec: 21-24 (4), 25 & 28 holidays, 29-31 (7), 1 Jan holiday, 4-6 Jan (10)
  assert.equal(dueDay(at('2026-12-18T15:00:00Z')), '2027-01-06')
})

test('due date: Easter is skipped', () => {
  // Mon 22 Mar 2027: 23-25 (3), Good Friday 26 & Easter Monday 29, 30 Mar - 7 Apr (10)
  assert.equal(dueDay(at('2027-03-22T09:00:00Z')), '2027-04-07')
})

test('payment time is read in London, including summer time', () => {
  // 23:30 UTC on 30 Jun 2027 is 00:30 on 1 Jul in London (BST)
  assert.equal(londonDay(at('2027-06-30T23:30:00Z')), '2027-07-01')
  // 23:30 UTC in winter is still the same day in London
  assert.equal(londonDay(at('2026-12-01T23:30:00Z')), '2026-12-01')
})

test('working days left, and late', () => {
  const due = '2026-12-14' // Monday
  assert.equal(workingDaysUntil(due, at('2026-12-14T12:00:00Z')), 0)
  assert.equal(workingDaysUntil(due, at('2026-12-11T12:00:00Z')), 1) // Fri -> Mon
  assert.equal(workingDaysUntil(due, at('2026-12-09T12:00:00Z')), 3)
  assert.equal(workingDaysUntil(due, at('2026-12-15T12:00:00Z')), -1)
  assert.equal(workingDaysUntil(due, at('2026-12-21T12:00:00Z')), -5)
})

test('urgency bands and wording', () => {
  assert.equal(urgencyOf(-1), 'late')
  assert.equal(urgencyOf(0), 'soon')
  assert.equal(urgencyOf(2), 'soon')
  assert.equal(urgencyOf(3), 'ok')
  assert.equal(dueCopy(0), 'Due today')
  assert.equal(dueCopy(1), 'Due tomorrow')
  assert.equal(dueCopy(4), 'Due in 4 working days')
  assert.equal(dueCopy(-1), '1 working day late')
  assert.equal(dueCopy(-3), '3 working days late')
})

test('CSV: quoting, numbers, blanks', () => {
  assert.equal(toCsvRows([['a', 'b, c', 'say "hi"', 'two\nlines', 79, null, undefined]]),
    'a,"b, c","say ""hi""","two\nlines",79,,')
  assert.equal(poundsCell(7900), '79.00')
  assert.equal(poundsCell(1), '0.01')
})

test('CSV: customer text cannot run as a spreadsheet formula', () => {
  assert.equal(toCsvRows([['=HYPERLINK("x")']]), `"'=HYPERLINK(""x"")"`)
  assert.equal(toCsvRows([['+44 7700 900000']]), "'+44 7700 900000")
  assert.equal(toCsvRows([['-5 off']]), "'-5 off")
  assert.equal(toCsvRows([['@cmd']]), "'@cmd")
  // Numbers are left alone, even negative ones
  assert.equal(toCsvRows([[-5]]), '-5')
})

test('tracking links: Royal Mail and Parcelforce only', () => {
  assert.equal(
    trackingLinkFor('Royal Mail', 'QA 1234 5678 9GB'),
    'https://www.royalmail.com/portal/rm/track?trackNumber=QA123456789GB',
  )
  assert.equal(
    trackingLinkFor('royal mail tracked 48', 'AB123'),
    'https://www.royalmail.com/portal/rm/track?trackNumber=AB123',
  )
  assert.equal(
    trackingLinkFor('Parcelforce', 'PB123456'),
    'https://www.parcelforce.com/portal/pw/track?trackNumber=PB123456',
  )
  assert.equal(trackingLinkFor('Evri', 'H00A1234'), '')
  assert.equal(trackingLinkFor('Royal Mail', '   '), '')
  // A number can't inject into the URL
  assert.equal(
    trackingLinkFor('Royal Mail', 'A&b=1'),
    'https://www.royalmail.com/portal/rm/track?trackNumber=A%26b%3D1',
  )
})
