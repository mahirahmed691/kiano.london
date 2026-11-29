/**
 * CSV for the admin's exports. Cells that start with = + - @ (or a tab/CR) are prefixed
 * with ' so a customer-typed name or note can't run as a formula in Excel or Sheets.
 */
export type CsvCell = string | number | null | undefined

function cell(value: CsvCell) {
  if (value === null || value === undefined) return ''
  let text = typeof value === 'number' ? String(value) : value
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

export function toCsvRows(rows: ReadonlyArray<ReadonlyArray<CsvCell>>) {
  return rows.map((row) => row.map(cell).join(',')).join('\r\n')
}

/** Saves a CSV with a BOM so Excel reads £ and accents correctly. */
export function downloadCsv(filename: string, rows: ReadonlyArray<ReadonlyArray<CsvCell>>) {
  const blob = new Blob([`﻿${toCsvRows(rows)}`], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Pence as plain pounds for spreadsheets: 7900 -> 79.00 */
export function poundsCell(pence: number) {
  return (pence / 100).toFixed(2)
}
