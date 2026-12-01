'use client'
import { useMemo, useState, useEffect } from 'react'
import { unitCalc, DEFAULT_ASSUMPTIONS, PROJECTS } from '@/lib/arteria'

const P = PROJECTS.arteria
const nf0 = new Intl.NumberFormat('sk-SK', { maximumFractionDigits: 0 })
const nf2 = new Intl.NumberFormat('sk-SK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const eur = (v) => (v == null || !Number.isFinite(v) ? '—' : `${v < 0 && Math.round(Math.abs(v)) > 0 ? '−' : ''}${nf0.format(Math.abs(Math.round(v))).replace(/\s/g, ' ')} €`)
const eur2 = (v) => (v == null || !Number.isFinite(v) ? '—' : `${v < 0 ? '−' : ''}${nf2.format(Math.abs(v)).replace(/\s/g, ' ')} €`)
const pct = (v) => (v == null || !Number.isFinite(v) ? '—' : `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(1).replace('.', ',')} %`)
const m2 = (v) => (v == null ? '' : `${String(Number(v)).replace('.', ',')} m²`)
const KIND = { apartman: 'Apartmán', byt: 'Byt' }
const STATUS = { free: 'Voľný', reserved: 'Rezervovaný', sold: 'Predaný' }
const SC = ['conservative', 'base', 'optimistic']
const num = (v) => (v === '' || v == null ? null : Number(String(v).replace(',', '.')))

/** Investičná kalkulačka ARTERIA Living pre investorov: výber jednotky, hypotéka a odhad výnosu z krátkodobého prenájmu. */
export default function ArteriaInvestor({ units: raw, updated, initial }) {
  const units = useMemo(() => raw.map((u) => ({ ...u, project: 'arteria', presale_price: Number(u.presale_price), area_interior: Number(u.area_interior) })), [raw])
  const [sel, setSel] = useState(() => (units.find((u) => u.code === initial && u.status !== 'sold') || units.find((u) => u.status === 'free') || units[0] || {}).code)
  const [kind, setKind] = useState('all'), [b, setB] = useState('all'), [maxP, setMaxP] = useState(''), [showSold, setShowSold] = useState(false)
  const [equityPct, setEquityPct] = useState(20), [rate, setRate] = useState(DEFAULT_ASSUMPTIONS.rate_pct), [years, setYears] = useState(DEFAULT_ASSUMPTIONS.years)
  const [occ, setOcc] = useState(''), [adr, setAdr] = useState(''), [copied, setCopied] = useState(false)
  const unit = units.find((u) => u.code === sel)
  const buildings = [...new Set(units.map((u) => u.building))]
  const shown = units.filter((u) => (showSold || u.status !== 'sold') && (kind === 'all' || u.kind === kind) && (b === 'all' || u.building === b) && (!num(maxP) || u.presale_price <= num(maxP)))
  const a = { ltv_pct: Math.max(0, Math.min(100, 100 - (num(equityPct) ?? 20))), rate_pct: num(rate) ?? 4, years: num(years) ?? 30, occupancy: num(occ), adr: num(adr) }
  const res = useMemo(() => (unit ? unitCalc(unit, a) : null), [unit, equityPct, rate, years, occ, adr])
  useEffect(() => { if (unit && typeof window !== 'undefined') window.history.replaceState(null, '', `${window.location.pathname}?j=${encodeURIComponent(unit.code)}`) }, [unit])
  if (!unit || !res) return <main className="ar"><p className="ar-note">Zatiaľ nie sú k dispozícii žiadne jednotky.</p></main>
  const { calc } = res, inv = calc.investment, base = calc.metrics.base, pay = calc.financing && !calc.financing.incomplete ? calc.financing : null
  const sc = SC.filter((k) => calc.str[k] && !calc.str[k].none)
  const copy = async () => { try { await navigator.clipboard.writeText(window.location.href); setCopied(true); setTimeout(() => setCopied(false), 2500) } catch { window.prompt('Skopíruj odkaz:', window.location.href) } }
  return (
    <main className="ar">
      <header className="ar-top"><img src="/assets/logo-transparent.png" alt="LIVE-IN International" width="120" height="52" /><span>Investičná kalkulačka</span></header>
      <section className="ar-hero">
        <div className="ar-eyebrow">{P.name} · {P.city}, Cintorínska</div>
        <h1>Koľko môže vynášať váš apartmán?</h1>
        <p>Vyberte jednotku, nastavte hypotéku a hneď uvidíte orientačný výnos z krátkodobého prenájmu so správou LIVE-IN. {P.offer}.</p>
      </section>

      <section className="ar-card ar-noprint" aria-label="Výber jednotky">
        <div className="ar-filters">
          <label>Typ<select value={kind} onChange={(e) => setKind(e.target.value)}><option value="all">Všetko</option><option value="apartman">Apartmány</option><option value="byt">Byty</option></select></label>
          <label>Budova<select value={b} onChange={(e) => setB(e.target.value)}><option value="all">Všetky</option>{buildings.map((x) => <option key={x} value={x}>{x}</option>)}</select></label>
          <label>Cena do (€)<input inputMode="numeric" value={maxP} onChange={(e) => setMaxP(e.target.value)} placeholder="napr. 250000" /></label>
          <label className="ar-check"><input type="checkbox" checked={showSold} onChange={(e) => setShowSold(e.target.checked)} />Zobraziť aj predané</label>
        </div>
        <div className="ar-units" role="listbox" aria-label="Jednotky">
          {shown.map((u) => (
            <button key={u.code} type="button" role="option" aria-selected={u.code === sel} disabled={u.status === 'sold'} className={`ar-unit ${u.status}${u.code === sel ? ' on' : ''}`} onClick={() => setSel(u.code)}>
              <b>{u.code}</b><span>{KIND[u.kind]} · {u.layout}</span><span>{u.floor_label} · {m2(u.area_interior)}</span><strong>{eur(u.presale_price)}</strong>
              {u.status !== 'free' && <i>{STATUS[u.status]}</i>}
            </button>
          ))}
          {!shown.length && <p className="ar-note">Žiadna jednotka nezodpovedá filtru.</p>}
        </div>
      </section>

      <section className="ar-card ar-sel">
        <div className="ar-sel-head">
          <div><div className="ar-eyebrow">{KIND[unit.kind]} {unit.code}{unit.status !== 'free' ? ` · ${STATUS[unit.status]}` : ''}</div><h2>{eur(unit.presale_price)} <small>s DPH</small></h2>
            <p className="ar-sub">{unit.layout} · {unit.floor_label} · budova {unit.building} · interiér {m2(unit.area_interior)}{unit.area_exterior ? ` · balkón/terasa ${m2(unit.area_exterior)}` : ''}{unit.cellar ? ` · pivnica ${m2(unit.cellar)}` : ''} · {unit.furnished ? 'plne zariadený' : 'štandard bez zariadenia'}</p></div>
          <div className="ar-noprint ar-actions"><button type="button" onClick={copy}>{copied ? 'Odkaz skopírovaný' : 'Skopírovať odkaz na jednotku'}</button><button type="button" className="dark" onClick={() => window.print()}>Tlačiť / uložiť PDF</button></div>
        </div>

        <div className="ar-inputs ar-noprint">
          <label>Vlastné zdroje (%)<input inputMode="decimal" value={equityPct} onChange={(e) => setEquityPct(e.target.value)} /><small>zvyšok je hypotéka</small></label>
          <label>Úrok hypotéky (% p. a.)<input inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} /></label>
          <label>Splatnosť (roky)<input inputMode="decimal" value={years} onChange={(e) => setYears(e.target.value)} /></label>
          <label>Obsadenosť (%)<input inputMode="decimal" value={occ} onChange={(e) => setOcc(e.target.value)} placeholder={calc.str.base && !calc.str.base.none ? String(Math.round(calc.str.base.occupancy)) : ''} /><small>prázdne = odhad 72 %</small></label>
          <label>Cena za noc (€)<input inputMode="decimal" value={adr} onChange={(e) => setAdr(e.target.value)} placeholder={calc.str.base && !calc.str.base.none ? String(Math.round(calc.str.base.adr)) : ''} /><small>prázdne = odhad LIVE-IN</small></label>
        </div>

        <div className="ar-kpis">
          <div className="ar-kpi"><b>{eur(inv.known_total)}</b><span>celková investícia (cena + náklady kúpy{unit.furnished ? '' : ' + zariadenie'})</span></div>
          <div className="ar-kpi"><b>{eur(base && base.equity != null ? base.equity : inv.known_total)}</b><span>vlastné zdroje{res.fin ? `, úver ${eur(res.fin.loan)}` : ''}</span></div>
          <div className="ar-kpi"><b>{pay ? eur(pay.payment) : '—'}</b><span>splátka hypotéky mesačne</span></div>
          <div className={`ar-kpi ${base && base.cashflow_month != null ? (base.cashflow_month >= 0 ? 'good' : 'bad') : ''}`}><b>{base && base.cashflow_month != null ? eur(base.cashflow_month) : '—'}</b><span>zostane mesačne po splátke (základný scenár)</span></div>
          <div className="ar-kpi"><b>{base ? pct(base.yield_total_pct) : '—'}</b><span>ročný výnos z celej investície</span></div>
          <div className="ar-kpi"><b>{base && base.cash_on_cash_pct != null ? pct(base.cash_on_cash_pct) : '—'}</b><span>ročný výnos z vlastných zdrojov</span></div>
        </div>

        {sc.length > 0 && (
          <div className="ar-tablewrap"><table className="ar-table">
            <thead><tr><th>Krátkodobý prenájom, mesačne</th>{sc.map((k) => <th key={k}>{calc.str[k].label}</th>)}</tr></thead>
            <tbody>
              <tr><td>Cena za obsadenú noc</td>{sc.map((k) => <td key={k}>{eur(calc.str[k].adr)}</td>)}</tr>
              <tr><td>Obsadenosť</td>{sc.map((k) => <td key={k}>{Math.round(calc.str[k].occupancy)}&nbsp;%</td>)}</tr>
              <tr><td>Príjem z prenájmu</td>{sc.map((k) => <td key={k}>{eur2(calc.str[k].month.income)}</td>)}</tr>
              <tr><td>Správa LIVE-IN, DPH, upratovanie, softvér</td>{sc.map((k) => { const x = calc.str[k].month; return <td key={k}>−{eur2(x.management + x.vat + x.cleaning + x.software)}</td> })}</tr>
              <tr><td>Energie, fond opráv, poistenie, daň (odhad)</td>{sc.map((k) => <td key={k}>−{eur2(calc.str[k].month.fixed || 0)}</td>)}</tr>
              <tr className="sum"><td>Čistý výsledok ročne (pred splátkou a zdanením)</td>{sc.map((k) => <td key={k}>{eur(calc.metrics[k].noi_year)}</td>)}</tr>
              <tr><td>Ročný výnos z celej investície</td>{sc.map((k) => <td key={k}>{pct(calc.metrics[k].yield_total_pct)}</td>)}</tr>
              {pay && <tr className="sum"><td>Po splátke hypotéky mesačne</td>{sc.map((k) => <td key={k} className={calc.metrics[k].cashflow_month < 0 ? 'neg' : 'pos'}>{eur(calc.metrics[k].cashflow_month)}</td>)}</tr>}
              {pay && <tr><td>Ročný výnos z vlastných zdrojov</td>{sc.map((k) => <td key={k}>{calc.metrics[k].cash_on_cash_pct != null ? pct(calc.metrics[k].cash_on_cash_pct) : '—'}</td>)}</tr>}
            </tbody>
          </table></div>
        )}

        {pay && <p className="ar-sub">Hypotéka {eur(pay.loan)} pri {pct(pay.rate_pct)} p. a. na {pay.years} rokov: splátka {eur2(pay.payment)} mesačne, v prvom roku {eur(pay.interestYear1)} úrokov a {eur(pay.principalYear1)} istiny, spolu na úrokoch {eur(pay.total_interest)}.</p>}
      </section>

      <section className="ar-card ar-fine">
        <h3>Ako sme to počítali</h3>
        <ul>
          <li>Krátkodobý prenájom (Airbnb a podobné portály) so správou LIVE-IN: správa 17 %, DPH 5 %, softvér 50 € mesačne, upratovanie na pobyt, 30-dňový mesiac.</li>
          <li>Cena za noc vychádza z mediánu našich bytov v Bratislave podľa počtu izieb a polohy v historickom centre. Tri scenáre sa líšia obsadenosťou ({sc.map((k) => `${calc.str[k].label.toLowerCase()} ${Math.round(calc.str[k].occupancy)} %`).join(', ')}).</li>
          <li>Náklady kúpy (1 % právne a administratívne, 1 % rezerva), energie, fond opráv, poistenie a daň sú odhad. {unit.furnished ? '' : 'Zariadenie je doplnené odhadom 450 €/m² interiéru. '}Skutočné hodnoty potvrdí developer, banka a správca budovy.</li>
          <li>Výsledok je pred daňou z príjmu a bez prípadného vrátenia DPH. Úrok 4 % p. a. je predpoklad, nie ponuka banky.</li>
        </ul>
        <p className="ar-disc">Ide o orientačný odhad podľa historických výsledkov portfólia LIVE-IN, nie o záruku výnosu ani záväznú ponuku. {P.prices_note} Stav jednotiek k {updated ? new Date(updated).toLocaleDateString('sk-SK') : 'dnešku'}.</p>
      </section>
      <footer className="ar-foot">Pripravil LIVE-IN International · správa krátkodobých prenájmov · <a href="https://live-in.international">live-in.international</a></footer>
    </main>
  )
}
