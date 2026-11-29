import { plateCopy, plateHref, plateWeekIndex, stillsHash, thisWeekPlate } from '../../src/lib/instagram-plates.js'
import { withDb } from './db.js'
import { housePath, sendMail, weekPlateLetterHtml, weekPlateLetterText } from './mail.js'
import { activeList, unsubscribeHeaders, unsubscribeUrl } from './list.js'
import { pushPlateToDevices } from './notices.js'

/**
 * Scheduled jobs only. With CRON_SECRET set (Vercel then sends it as a Bearer token on
 * every cron call), nothing else gets in. The x-vercel-cron header can be sent by anyone,
 * so it is only trusted while no secret is configured, to keep existing crons running.
 */
export function cronAuthorized(request: Request) {
  const secret = process.env.CRON_SECRET?.trim()
  if (secret) return request.headers.get('authorization') === `Bearer ${secret}`
  if (request.headers.get('x-vercel-cron') === '1') {
    console.warn('Cron accepted on x-vercel-cron alone. Set CRON_SECRET in Vercel to lock this down.')
    return true
  }
  return false
}

export function isWeekPlateRequest(request: Request) {
  const url = new URL(request.url)
  return (
    url.pathname.endsWith('/stills-week') ||
    url.searchParams.get('section') === 'week' ||
    cronAuthorized(request)
  )
}

export async function sendWeekPlate() {
  const week = thisWeekPlate()
  const weekKey = `${plateWeekIndex()}-${week.id}`
  const copy = plateCopy(week.caption)
  const line = copy.lines[0] ?? week.alt
  const href = housePath(stillsHash(week))
  const image = plateHref(week.src)

  const sql = await withDb()
  const claimed = (await sql`
    INSERT INTO plate_letters (week_key, plate_id)
    VALUES (${weekKey}, ${week.id})
    ON CONFLICT (week_key) DO NOTHING
    RETURNING week_key
  `) as { week_key: string }[]

  if (claimed.length === 0) {
    return Response.json({ ok: true, already: true, plate: week.id })
  }

  const names = await activeList(sql)

  let emailed = 0
  for (const row of names) {
    const mail = await sendMail({
      to: row.email,
      subject: `${week.name} — Kiano London`,
      text: weekPlateLetterText({
        name: week.name,
        place: week.place,
        line,
        href,
        unsubscribe: unsubscribeUrl(row.token),
      }),
      html: weekPlateLetterHtml({
        name: week.name,
        place: week.place,
        line,
        image,
        href,
        unsubscribe: unsubscribeUrl(row.token),
      }),
      idempotencyKey: `plate-week/${weekKey}/${row.email}`,
      headers: unsubscribeHeaders(row.token),
    })
    if (mail.sent) emailed += 1
  }

  const pushed = await pushPlateToDevices(
    week.name,
    `This week${week.place ? ` · ${week.place}` : ''}. ${line}`,
    stillsHash(week),
  )

  await sql`
    UPDATE plate_letters
    SET emailed = ${emailed}, pushed = ${pushed.sent}
    WHERE week_key = ${weekKey}
  `

  return Response.json({
    ok: true,
    plate: week.id,
    emailed,
    pushed: pushed.sent,
  })
}
