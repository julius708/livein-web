import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { TOKEN_RE, loadUnits } from '../lib/arteria-public.js'
import { unitCalc, unitSummary } from '../lib/arteria.js'

test('kód odkazu: len dlhý hexadecimálny reťazec', () => {
  assert.ok(TOKEN_RE.test('52d54ad9be9e47e0a0ff42db86723908f1facc13'))
  for (const bad of ['', 'abc', 'x'.repeat(40), '../etc/passwd', '52d54ad9be9e47e0a0ff42db86723908f1facc13/../x', 'A'.repeat(40)]) assert.equal(TOKEN_RE.test(bad), false, bad)
})
test('neplatný kód sa ani nepošle do databázy', async () => {
  const orig = globalThis.fetch; let called = 0
  globalThis.fetch = async () => { called++; return { ok: true, json: async () => null } }
  try { assert.equal(await loadUnits('zly'), null); assert.equal(called, 0) } finally { globalThis.fetch = orig }
})
test('načítanie jednotiek: platná odpoveď prejde, chyba a null nie', async () => {
  const orig = globalThis.fetch
  try {
    globalThis.fetch = async () => ({ ok: true, json: async () => ({ project: 'arteria', units: [{ code: 'C2.1.1' }] }) })
    assert.equal((await loadUnits('a'.repeat(40))).units.length, 1)
    globalThis.fetch = async () => ({ ok: true, json: async () => null })
    assert.equal(await loadUnits('a'.repeat(40)), null)
    globalThis.fetch = async () => ({ ok: false, json: async () => ({}) })
    assert.equal(await loadUnits('a'.repeat(40)), null)
    globalThis.fetch = async () => { throw new Error('sieť') }
    assert.equal(await loadUnits('a'.repeat(40)), null)
  } finally { globalThis.fetch = orig }
})
test('stránka je skrytá: noindex, mimo mapy stránok a v robots, bez uloženia do vyrovnávacej pamäte', () => {
  const page = readFileSync('app/arteria/[token]/page.js', 'utf8')
  assert.match(page, /index: false/); assert.match(page, /force-dynamic/)
  assert.match(readFileSync('next.config.mjs', 'utf8'), /source: '\/arteria\/:path\*'[^\n]*noindex/)
  assert.match(readFileSync('app/robots.js', 'utf8'), /disallow: \['\/arteria\/'\]/)
  assert.doesNotMatch(readFileSync('app/sitemap.js', 'utf8'), /arteria/i)
})
test('rovnaký výpočet ako v appke: C2.1.1 pri 80 % úvere, 4 % a 30 rokoch', () => {
  const u = { project: 'arteria', code: 'C2.1.1', rooms: 1, area_interior: 15.8, presale_price: 175000, furnished: true }
  assert.equal(unitCalc(u).calc.financing.payment, 668.38)
  const s = unitSummary(u)
  assert.ok(s.ok && s.yield_pct > 7 && s.yield_pct < 8)   // 79 € za noc, 75 % obsadenosť
  const c = unitCalc(u).calc.str
  assert.deepEqual([c.base.adr, c.base.occupancy], [79, 75])
})
