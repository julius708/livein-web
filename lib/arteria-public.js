// Verejné (neindexované) čítanie jednotiek ARTERIA Living: len s platným kódom odkazu. Kód overí databáza (funkcia inv_public_units), vráti len polia vhodné pre investora.
const URL_BASE = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://lumshjqwpffhtcejzaac.supabase.co'
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imx1bXNoanF3cGZmaHRjZWp6YWFjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTAxODQxNjksImV4cCI6MjEwNTc2MDE2OX0.2zq4awv-O1RWAhzLtBpvyX5U99dc1OP1VFeGmOSyGi4'

export const TOKEN_RE = /^[a-f0-9]{24,64}$/

/** @returns {Promise<{project:string, updated_at:string, units:Array}|null>} null = neplatný alebo vypnutý odkaz */
export async function loadUnits(token) {
  if (!TOKEN_RE.test(String(token || ''))) return null
  try {
    const r = await fetch(`${URL_BASE}/rest/v1/rpc/inv_public_units`, {
      method: 'POST',
      headers: { apikey: ANON, authorization: `Bearer ${ANON}`, 'content-type': 'application/json' },
      body: JSON.stringify({ p_token: token }),
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    })
    if (!r.ok) return null
    const j = await r.json()
    return j && Array.isArray(j.units) ? j : null
  } catch { return null }
}
