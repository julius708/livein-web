import { notFound } from 'next/navigation'
import ArteriaInvestor from '@/components/ArteriaInvestor'
import { loadUnits } from '@/lib/arteria-public'
import '../../arteria.css'

export const dynamic = 'force-dynamic'
// Stránka je dostupná len s odkazom: nie je v menu, v mape stránok ani vo vyhľadávačoch.
export const metadata = {
  title: 'ARTERIA Living · investičná kalkulačka | LIVE-IN',
  description: 'Vyberte jednotku v projekte ARTERIA Living a vypočítajte si orientačný výnos z krátkodobého prenájmu aj s hypotékou.',
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false, noimageindex: true } },
}

export default async function Page({ params, searchParams }) {
  const { token } = await params
  const data = await loadUnits(token)
  if (!data) notFound()
  const sp = (await searchParams) || {}
  return <ArteriaInvestor units={data.units} updated={data.updated_at} initial={typeof sp.j === 'string' ? sp.j.slice(0, 20) : ''} />
}
