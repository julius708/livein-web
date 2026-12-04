const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const EMAIL = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/
const MAX_BODY = 16384
const CRM_URL = 'https://app.live-in.international/api/crm/create-lead'
const RESEND_URL = 'https://api.resend.com/emails'
const response = (success, status) => Response.json({ success }, { status, headers: { 'cache-control': 'no-store' } })

async function readForm(request) {
  const reader = request.body?.getReader()
  if (!reader) throw new Error('body')
  const decoder = new TextDecoder()
  let text = '', size = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > MAX_BODY) {
        await reader.cancel().catch(() => {})
        throw new RangeError('size')
      }
      text += decoder.decode(value, { stream: true })
    }
    return JSON.parse(text + decoder.decode())
  } finally { reader.releaseLock() }
}

function validate(data) {
  if (!data || Array.isArray(data) || typeof data !== 'object' || data.consent !== true || data.website) return null
  const fields = { submission_id: 36, name: 140, email: 254, phone: 50, city: 140, form_type: 140, details: 1800 }
  const clean = {}
  for (const [k, max] of Object.entries(fields)) {
    const value = data[k] ?? ''
    if (typeof value !== 'string' || value.length > max) return null
    clean[k] = value.trim()
  }
  if (!UUID.test(clean.submission_id) || !clean.name || !clean.city || !clean.form_type ||
      !EMAIL.test(clean.email) || clean.phone.replace(/\D/g, '').length < 6) return null
  return clean
}

export function makeHandler({ env = process.env, send = fetch, logger = console } = {}) {
  const allowed = new Set(['https://live-in.international', 'https://www.live-in.international',
    ...(env.WEB_ENQUIRY_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean)])
  const recipients = [...new Set((env.WEB_ENQUIRY_TO || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean))]
  return async request => {
    if (!allowed.has(request.headers.get('origin'))) return response(false, 403)
    if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') || '')) return response(false, 400)
    if (Number(request.headers.get('content-length')) > MAX_BODY) return response(false, 413)
    let form
    try { form = validate(await readForm(request)) }
    catch (error) { return response(false, error instanceof RangeError ? 413 : 400) }
    if (!form) return response(false, 400)
    if (!env.WEB_ENQUIRY_RESEND_KEY || !env.WEB_ENQUIRY_FROM || !env.WEB_ENQUIRY_CRM_KEY ||
        !recipients.length || recipients.some(e => !EMAIL.test(e))) {
      logger.error('[web-enquiry] missing delivery configuration')
      return response(false, 503)
    }
    const note = ('Služba: ' + form.form_type + '\n' + form.details + '\nReferenčné ID: ' + form.submission_id).slice(0, 2000)
    const emailBody = {
      from: env.WEB_ENQUIRY_FROM, to: recipients, subject: 'Nový dopyt z webu LIVE-IN',
      text: ['Referenčné ID: ' + form.submission_id, 'Meno: ' + form.name, 'E-mail: ' + form.email,
        'Telefón: ' + form.phone, 'Mesto: ' + form.city, 'Služba: ' + form.form_type, '', form.details].join('\n')
    }
    const crmBody = { name: form.name, email: form.email, phone: form.phone, city: form.city,
      source: 'Web formulár', origin_detail: 'live-in.international', note }
    const requestJSON = (url, headers, body) => send(url, { method: 'POST', redirect: 'error',
      headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body),
      signal: AbortSignal.timeout(18000) }).then(async r => ({ ok: r.ok, status: r.status, data: await r.json().catch(() => null) }))
    const [mail, crm] = await Promise.allSettled([
      requestJSON(RESEND_URL, { authorization: 'Bearer ' + env.WEB_ENQUIRY_RESEND_KEY,
        'idempotency-key': 'live-in-web-enquiry/' + form.submission_id }, emailBody),
      requestJSON(CRM_URL, { 'x-crm-secret': env.WEB_ENQUIRY_CRM_KEY }, crmBody)
    ])
    const mailOk = mail.status === 'fulfilled' && mail.value.ok && Boolean(mail.value.data?.id)
    const crmOk = crm.status === 'fulfilled' && crm.value.ok && crm.value.data?.ok === true && Boolean(crm.value.data?.lead_id)
    if (!mailOk || !crmOk) {
      logger.error('[web-enquiry] delivery unconfirmed', { submission: form.submission_id,
        mail: mail.status === 'fulfilled' ? mail.value.status : 'network',
        crm: crm.status === 'fulfilled' ? crm.value.status : 'network', mailOk, crmOk })
      return response(false, 503)
    }
    return response(true, 200)
  }
}
