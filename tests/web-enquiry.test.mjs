import test from 'node:test'
import assert from 'node:assert/strict'
import { makeHandler } from '../lib/web-enquiry.mjs'

const origin = 'https://live-in.international'
const id = '59fc5cad-dc86-4473-9b9d-054805ac867b'
const env = { WEB_ENQUIRY_RESEND_KEY: 'mock-mail-key', WEB_ENQUIRY_CRM_KEY: 'mock-crm-key',
  WEB_ENQUIRY_FROM: 'web@example.test', WEB_ENQUIRY_TO: 'team@example.test,owner@example.test' }
const form = { submission_id: id, name: 'Test', email: 'guest@example.test', phone: '+421 900 000 000', city: 'Bratislava',
  form_type: 'Správa', details: 'Skúška', consent: true, website: '' }
const req = (data = form, from = origin) => new Request(origin + '/api/web-enquiry', { method: 'POST',
  headers: { origin: from, 'content-type': 'application/json' }, body: JSON.stringify(data) })
const run = ({ env: config = env, mail = 200, crm = 200, reply } = {}) => {
  const calls = [], errors = []
  const handler = makeHandler({ env: config, logger: { error: (...args) => errors.push(args) },
    send: async (url, opts) => {
      const isMail = url === 'https://api.resend.com/emails'
      assert(isMail || url === 'https://app.live-in.international/api/crm/create-lead')
      calls.push({ url, headers: opts.headers, body: JSON.parse(opts.body) })
      return Response.json(isMail ? (reply ?? { id: 'm1' }) : { ok: true, lead_id: 7 }, { status: isMail ? mail : crm })
    } })
  return { handler, calls, errors }
}
test('requires both deliveries and sends the expected data to the existing CRM and internal inboxes', async () => {
  const { handler, calls } = run()
  const res = await handler(req())
  assert.equal(res.status, 200); assert.deepEqual(await res.json(), { success: true })
  assert.equal(calls.length, 2)
  assert.deepEqual(calls[0].body.to, ['team@example.test','owner@example.test'])
  assert.equal(calls[0].headers['idempotency-key'], 'live-in-web-enquiry/' + id)
  assert.match(calls[0].body.text, /Skúška/)
  assert.equal(calls[1].body.source, 'Web formulár')
  assert.match(calls[1].body.note, new RegExp(id))
})
test('keeps the mail idempotency key and payload across retries; partial failure is not confirmed', async () => {
  const { handler, calls, errors } = run({ crm: 503 })
  assert.equal((await handler(req())).status, 503)
  assert.equal((await handler(req())).status, 503)
  assert.deepEqual(calls[0], calls[2])
  assert.equal(errors.length, 2)
  assert(!JSON.stringify(errors).includes('guest@example.test'))
})
test('does not confirm when email returns no message ID', async () => {
  const { handler } = run({ reply: {} })
  assert.equal((await handler(req())).status, 503)
})
test('rejects invalid origin, missing consent, invalid ID and oversized body before any delivery', async () => {
  const { handler, calls } = run()
  assert.equal((await handler(req(form, 'https://other.example'))).status, 403)
  assert.equal((await handler(req({ ...form, website: 'bot' }))).status, 400)
  assert.equal((await handler(req({ ...form, consent: false }))).status, 400)
  assert.equal((await handler(req({ ...form, submission_id: 'bad' }))).status, 400)
  assert.equal((await handler(req({ ...form, overflow: 'a'.repeat(17000) }))).status, 413)
  assert.equal(calls.length, 0)
})
test('missing configuration fails safely with no outbound calls', async () => {
  const { handler, calls } = run({ env: {} })
  assert.equal((await handler(req())).status, 503)
  assert.equal(calls.length, 0)
})
