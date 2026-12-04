/** Browser error reports: /api/client-error → notices POST. */
import assert from 'node:assert/strict'
import test from 'node:test'

const { clientError: POST, isClientError } = await import('../api/_lib/client-error.ts')
const post = (body: string, headers: Record<string, string> = {}, path = '/api/client-error') =>
  POST(new Request(`https://www.kiano.london${path}`, { method: 'POST', body, headers }))

test('a report is logged as one client_error line and nothing else happens', async () => {
  const lines: string[] = []
  const original = console.error
  console.error = (line: string) => lines.push(line)
  try {
    const res = await post(JSON.stringify({ kind: 'render', message: 'boom', path: '/shop', stack: 'x'.repeat(5000) }), {
      origin: 'https://www.kiano.london',
    })
    assert.equal(res.status, 204)
    assert.equal(lines.length, 1)
    const logged = JSON.parse(lines[0]!)
    assert.equal(logged.tag, 'client_error')
    assert.equal(logged.message, 'boom')
    assert.equal(logged.stack.length, 2000, 'clipped')
  } finally {
    console.error = original
  }
})

test('the rewritten path (?section=client-error) is accepted too', async () => {
  const original = console.error
  console.error = () => {}
  try {
    const res = await post(JSON.stringify({ message: 'x' }), {}, '/api/notices?section=client-error')
    assert.equal(res.status, 204)
  } finally {
    console.error = original
  }
})

test('other origins, oversized and malformed bodies are refused', async () => {
  assert.equal((await post('{"message":"x"}', { origin: 'https://evil.example' })).status, 403)
  assert.equal((await post('{"message":"x"}', { origin: 'null' })).status, 403)
  assert.equal((await post('x'.repeat(9000))).status, 413)
  assert.equal((await post('not json')).status, 400)
})

test('routing: only the client-error path and section are taken', () => {
  const req = (path: string) => new Request(`https://www.kiano.london${path}`, { method: 'POST' })
  assert.ok(isClientError(req('/api/client-error')))
  assert.ok(isClientError(req('/api/notices?section=client-error')))
  assert.ok(!isClientError(req('/api/notices')))
})

test('CSP report-only violations are logged as csp_violation with the page path only', async () => {
  const lines: string[] = []
  const original = console.warn
  console.warn = (line: string) => lines.push(line)
  try {
    const report = {
      'csp-report': {
        'document-uri': 'https://www.kiano.london/shop?ref=secret',
        'effective-directive': 'script-src-elem',
        'blocked-uri': 'https://evil.example/x.js',
        disposition: 'report',
      },
    }
    const res = await post(JSON.stringify(report), { 'content-type': 'application/csp-report' })
    assert.equal(res.status, 204)
    const logged = JSON.parse(lines[0]!)
    assert.equal(logged.tag, 'csp_violation')
    assert.equal(logged.page, '/shop', 'no query string')
    assert.equal(logged.directive, 'script-src-elem')
  } finally {
    console.warn = original
  }
})
