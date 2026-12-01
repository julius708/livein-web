'use client'
import { useMemo, useState, useEffect } from 'react'
import { unitCalc, DEFAULT_ASSUMPTIONS, PROJECTS } from '@/lib/arteria'

const P = PROJECTS.arteria
const nf0 = new Intl.NumberFormat('sk-SK', { maximumFractionDigits: 0 })
const nf2 = new Intl.NumberFormat('sk-SK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const NB = ' '
const eur = (v) => (v == null || !Number.isFinite(v) ? '—' : `${v < 0 && Math.round(Math.abs(v)) > 0 ? '−' : ''}${nf0.format(Math.abs(Math.round(v))).replace(/\s/g, NB)}${NB}€`)
const eur2 = (v) => (v == null || !Number.isFinite(v) ? '—' : `${v < 0 ? '−' : ''}${nf2.format(Math.abs(v)).replace(/\s/g, NB)}${NB}€`)
const pct = (v) => (v == null || !Number.isFinite(v) ? '—' : `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(1).replace('.', ',')}${NB}%`)
const m2 = (v) => (v == null ? '' : `${String(Number(v)).replace('.', ',')}${NB}m²`)
const KIND = { apartman: 'Apartmán', byt: 'Byt' }
const STATUS = { free: 'Voľný', reserved: 'Rezervovaný', sold: 'Predaný' }
const SC = ['conservative', 'base', 'optimistic']
const ACCENT = { C2: '#b7a4b3', C4: '#dccb97', C8: '#aebdc4' }
const num = (v) => (v === '' || v == null ? null : Number(String(v).replace(',', '.')))
const short = (u) => u.code.slice(u.building.length + 1)

/** Investičná kalkulačka ARTERIA Living (Cintorínska, Bratislava) pre investorov: budova s jednotkami, hypotéka a odhad výnosu z krátkodobého prenájmu. */
export default function ArteriaInvestor({ units: raw, updated, initial }) {
  const units = useMemo(() => raw.map((u) => ({ ...u, project: 'arteria', presale_price: Number(u.presale_price), area_interior: Number(u.area_interior) })), [raw])
  const [sel, setSel] = useState(() => (units.find((u) => u.code === initial && u.status !== 'sold') || units.find((u) => u.status === 'free') || units[0] || {}).code)
  const unit = units.find((u) => u.code === sel)
  const [bld, setBld] = useState(unit ? unit.building : 'C2'), [view, setView] = useState('budova')
  const [kind, setKind] = useState('all'), [maxP, setMaxP] = useState(''), [showSold, setShowSold] = useState(false)
  const [equityPct, setEquityPct] = useState(20), [rate, setRate] = useState(DEFAULT_ASSUMPTIONS.rate_pct), [years, setYears] = useState(DEFAULT_ASSUMPTIONS.years)
  const [occ, setOcc] = useState(''), [adr, setAdr] = useState(''), [copied, setCopied] = useState(false)
  const buildings = [...new Set(units.map((u) => u.building))]
  const match = (u) => (kind === 'all' || u.kind === kind) && (!num(maxP) || u.presale_price <= num(maxP))
  const a = { ltv_pct: Math.max(0, Math.min(100, 100 - (num(equityPct) ?? 20))), rate_pct: num(rate) ?? 4, years: num(years) ?? 30, occupancy: num(occ), adr: num(adr) }
  const res = useMemo(() => (unit ? unitCalc(unit, a) : null), [unit, equityPct, rate, years, occ, adr])
  useEffect(() => { if (unit && typeof window !== 'undefined') window.history.replaceState(null, '', `${window.location.pathname}?j=${encodeURIComponent(unit.code)}`) }, [unit])
  const stats = useMemo(() => {
    const free = units.filter((u) => u.status === 'free')
    const prices = free.map((u) => u.presale_price), areas = units.map((u) => u.area_interior)
    return { total: units.length, free: free.length, from: prices.length ? Math.min(...prices) : null, a1: areas.length ? Math.floor(Math.min(...areas)) : null, a2: areas.length ? Math.ceil(Math.max(...areas)) : null }
  }, [units])
  if (!unit || !res) return <main className="ar"><p className="ar-note">Zatiaľ nie sú k dispozícii žiadne jednotky.</p></main>

  const { calc } = res, inv = calc.investment, base = calc.metrics.base, pay = calc.financing && !calc.financing.incomplete ? calc.financing : null
  const sc = SC.filter((k) => calc.str[k] && !calc.str[k].none), bm = calc.str.base && !calc.str.base.none ? calc.str.base.month : null
  const choose = (u) => { if (u.status === 'sold') return; setSel(u.code); setBld(u.building); document.getElementById('ar-calc')?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }) }
  const copy = async () => { try { await navigator.clipboard.writeText(window.location.href); setCopied(true); setTimeout(() => setCopied(false), 2500) } catch { window.prompt('Skopíruj odkaz:', window.location.href) } }
  const floors = useMemo(() => {
    const by = new Map()
    for (const u of units.filter((x) => x.building === bld)) { const k = u.floor_no; if (!by.has(k)) by.set(k, { no: k, label: u.floor_label, units: [] }); by.get(k).units.push(u) }
    return [...by.values()].sort((x, y) => y.no - x.no)
  }, [units, bld])
  const maxTot = Math.max(1, ...floors.map((f) => f.units.reduce((t, x) => t + Math.max(12, x.area_interior), 0)))
  // kam idú peniaze: rozdelenie mesačného príjmu v základnom scenári
  const flow = bm ? (() => {
    const income = bm.income, ops = bm.management + bm.vat + bm.cleaning + bm.software, own = bm.fixed || 0, loan = pay ? pay.payment : 0
    const left = income - ops - own - loan
    const seg = [['Správa a prevádzka', ops, 'ops'], ['Náklady majiteľa', own, 'own'], ...(pay ? [['Splátka hypotéky', loan, 'loan']] : []), ...(left > 0 ? [['Zostane vám', left, 'left']] : [])]
    const total = seg.reduce((t, s) => t + s[1], 0) || 1
    return { seg: seg.map(([l, v, k]) => ({ l, v, k, w: (v / total) * 100 })), left, income }
  })() : null
  const months = base && base.months ? base.months : null
  const mMax = months ? Math.max(...months.map((m) => m.value), pay ? pay.payment : 0, 1) : 1

  return (
    <main className="ar">
      <header className="ar-top"><img src="/assets/logo-transparent.png" alt="LIVE-IN International" width="120" height="52" /><span>Investičná kalkulačka</span></header>

      <section className="ar-hero">
        <figure className="ar-hero-fig">
          <img src="/arteria/render.webp" alt="Vizualizácia projektu ARTERIA Living na Cintorínskej ulici v Bratislave" width="1900" height="931" fetchPriority="high" />
          <figcaption>Vizualizácia projektu (zdroj: ARTERIA Living). Ilustračné, konečný vzhľad sa môže líšiť.</figcaption>
        </figure>
        <div className="ar-hero-copy">
          <div className="ar-eyebrow">ARTERIA Living · Cintorínska, Bratislava</div>
          <h1>Bývanie na Cintorínskej.<br /><em>Koľko môže vynášať?</em></h1>
          <p>Prvá etapa v historickom centre, pár krokov od Kamenného námestia a hotela Kyjev. Vyberte si jednotku v budove a prepočítajte si výnos z krátkodobého prenájmu aj s hypotékou.</p>
          <ul className="ar-chips">
            <li><b>{stats.free}</b> voľných z {stats.total}</li>
            {stats.from != null && <li>od <b>{eur(stats.from)}</b></li>}
            <li><b>{stats.a1}–{stats.a2}</b>{NB}m²</li>
            <li>Friends &amp; Family</li>
          </ul>
        </div>
      </section>

      <section className="ar-card ar-noprint" aria-label="Výber jednotky" id="ar-pick">
        <div className="ar-pick-head">
          <div>
            <h2>Vyberte si jednotku</h2>
            <p className="ar-sub">Každé políčko je jedna jednotka. Širšie políčko = väčší byt. Ťuknite na voľnú jednotku a kalkulácia sa prepočíta.</p>
          </div>
          <div className="ar-tabs" role="tablist" aria-label="Zobrazenie">
            <button role="tab" aria-selected={view === 'budova'} className={view === 'budova' ? 'on' : ''} onClick={() => setView('budova')}>Budova</button>
            <button role="tab" aria-selected={view === 'zoznam'} className={view === 'zoznam' ? 'on' : ''} onClick={() => setView('zoznam')}>Zoznam</button>
          </div>
        </div>
        <div className="ar-filters">
          <label>Typ<select value={kind} onChange={(e) => setKind(e.target.value)}><option value="all">Všetko</option><option value="apartman">Apartmány</option><option value="byt">Byty</option></select></label>
          <label>Cena do (€)<input inputMode="numeric" value={maxP} onChange={(e) => setMaxP(e.target.value)} placeholder="napr. 250000" /></label>
          {view === 'zoznam' && <label className="ar-check"><input type="checkbox" checked={showSold} onChange={(e) => setShowSold(e.target.checked)} />Zobraziť aj predané</label>}
        </div>

        {view === 'budova' ? (
          <>
            <div className="ar-btabs" role="tablist" aria-label="Budova">
              {buildings.map((b) => { const f = units.filter((u) => u.building === b && u.status === 'free').length; return (
                <button key={b} role="tab" aria-selected={bld === b} className={bld === b ? 'on' : ''} style={{ '--acc': ACCENT[b] || '#ccc' }} onClick={() => setBld(b)}><i /><b>{b}</b><span>{f} voľných</span></button>) })}
            </div>
            <div className="ar-facade" style={{ '--acc': ACCENT[bld] || '#ccc' }}>
              <div className="ar-roof" aria-hidden="true" />
              {floors.map((fl) => { const tot = fl.units.reduce((t, x) => t + Math.max(12, x.area_interior), 0); return (
                <div className="ar-floor" key={fl.no}>
                  <span className="ar-fl">{fl.label}</span>
                  <div className="ar-cells">
                    {fl.units.map((u) => { const dim = u.status === 'free' && !match(u); return (
                      <button key={u.code} type="button" disabled={u.status === 'sold'} onClick={() => choose(u)} style={{ flexGrow: Math.max(12, u.area_interior) }}
                        className={`ar-cell ${u.status}${u.code === sel ? ' on' : ''}${dim ? ' dim' : ''}`}
                        aria-label={`${KIND[u.kind]} ${u.code}, ${u.layout}, ${m2(u.area_interior)}, ${eur(u.presale_price)}, ${STATUS[u.status]}`} title={`${u.code} · ${u.layout} · ${m2(u.area_interior)} · ${eur(u.presale_price)}${u.status !== 'free' ? ' · ' + STATUS[u.status] : ''}`}>
                        <b>{short(u)}</b><small>{u.status === 'sold' ? 'predané' : u.status === 'reserved' ? 'rezerv.' : `${Math.round(u.presale_price / 1000)} k`}</small>
                      </button>) })}
                    {maxTot - tot > 1 && <span className="ar-spacer" aria-hidden="true" style={{ flexGrow: maxTot - tot }} />}
                  </div>
                </div>) })}
              <div className="ar-ground" aria-hidden="true" />
            </div>
            <ul className="ar-legend"><li><i className="free" />Voľný</li><li><i className="reserved" />Rezervovaný</li><li><i className="sold" />Predaný</li><li><i className="on" />Vybraný</li></ul>
          </>
        ) : (
          <div className="ar-units" role="listbox" aria-label="Jednotky">
            {units.filter((u) => (showSold || u.status !== 'sold') && match(u)).map((u) => (
              <button key={u.code} type="button" role="option" aria-selected={u.code === sel} disabled={u.status === 'sold'} className={`ar-unit ${u.status}${u.code === sel ? ' on' : ''}`} onClick={() => choose(u)} style={{ '--acc': ACCENT[u.building] || '#ccc' }}>
                <b>{u.code}</b><span>{KIND[u.kind]} · {u.layout}</span><span>{u.floor_label} · {m2(u.area_interior)}</span><strong>{eur(u.presale_price)}</strong>
                {u.status !== 'free' && <i>{STATUS[u.status]}</i>}
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="ar-card ar-sel" id="ar-calc" style={{ '--acc': ACCENT[unit.building] || '#ccc' }}>
        <div className="ar-sel-hero">
          <div>
            <div className="ar-eyebrow light">{KIND[unit.kind]} {unit.code}{unit.status !== 'free' ? ` · ${STATUS[unit.status]}` : ''}</div>
            <h2>{eur(unit.presale_price)} <small>s DPH</small></h2>
            <ul className="ar-specs"><li>{unit.layout}</li><li>{unit.floor_label}</li><li>budova {unit.building}</li><li>interiér {m2(unit.area_interior)}</li>{unit.area_exterior ? <li>balkón/terasa {m2(unit.area_exterior)}</li> : null}{unit.cellar ? <li>pivnica {m2(unit.cellar)}</li> : null}<li>{unit.furnished ? 'plne zariadený' : 'štandard bez zariadenia'}</li></ul>
          </div>
          <div className="ar-result">
            <span>Po splátke hypotéky vám mesačne zostane</span>
            <b className={base && base.cashflow_month != null && base.cashflow_month < 0 ? 'neg' : ''}>{base && base.cashflow_month != null ? eur(base.cashflow_month) : '—'}</b>
            <small>základný scenár · ročný výnos z celej investície {base ? pct(base.yield_total_pct) : '—'}</small>
          </div>
        </div>
        <div className="ar-actions ar-noprint"><button type="button" onClick={copy}>{copied ? 'Odkaz skopírovaný' : 'Skopírovať odkaz na jednotku'}</button><button type="button" className="dark" onClick={() => window.print()}>Tlačiť / uložiť PDF</button></div>

        <div className="ar-inputs ar-noprint">
          <label>Vlastné zdroje (%)<input inputMode="decimal" value={equityPct} onChange={(e) => setEquityPct(e.target.value)} /><small>zvyšok je hypotéka</small></label>
          <label>Úrok hypotéky (% p. a.)<input inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} /></label>
          <label>Splatnosť (roky)<input inputMode="decimal" value={years} onChange={(e) => setYears(e.target.value)} /></label>
          <label>Obsadenosť (%)<input inputMode="decimal" value={occ} onChange={(e) => setOcc(e.target.value)} placeholder={bm ? String(Math.round(calc.str.base.occupancy)) : ''} /><small>prázdne = odhad 72 %</small></label>
          <label>Cena za noc (€)<input inputMode="decimal" value={adr} onChange={(e) => setAdr(e.target.value)} placeholder={bm ? String(Math.round(calc.str.base.adr)) : ''} /><small>prázdne = odhad LIVE-IN</small></label>
        </div>

        <div className="ar-kpis">
          <div className="ar-kpi"><b>{eur(inv.known_total)}</b><span>celková investícia (cena + náklady kúpy{unit.furnished ? '' : ' + zariadenie'})</span></div>
          <div className="ar-kpi"><b>{eur(base && base.equity != null ? base.equity : inv.known_total)}</b><span>vlastné zdroje{res.fin ? `, úver ${eur(res.fin.loan)}` : ''}</span></div>
          <div className="ar-kpi"><b>{pay ? eur(pay.payment) : '—'}</b><span>splátka hypotéky mesačne</span></div>
          <div className="ar-kpi"><b>{base ? eur(base.noi_year) : '—'}</b><span>čistý výsledok ročne (pred splátkou a zdanením)</span></div>
          <div className="ar-kpi"><b>{base ? pct(base.yield_total_pct) : '—'}</b><span>ročný výnos z celej investície</span></div>
          <div className="ar-kpi"><b>{base && base.cash_on_cash_pct != null ? pct(base.cash_on_cash_pct) : '—'}</b><span>ročný výnos z vlastných zdrojov</span></div>
        </div>

        {flow && (
          <div className="ar-flow">
            <h3>Kam ide mesačný príjem {eur(flow.income)}</h3>
            <div className="ar-bar" role="img" aria-label={flow.seg.map((s) => `${s.l} ${eur(s.v)}`).join(', ')}>{flow.seg.map((s) => <i key={s.k} className={s.k} style={{ width: `${s.w}%` }} title={`${s.l}: ${eur(s.v)}`} />)}</div>
            <ul className="ar-bar-legend">{flow.seg.map((s) => <li key={s.k}><i className={s.k} />{s.l}<b>{eur(s.v)}</b></li>)}{flow.left < 0 && <li><i className="gap" />Chýba na splátku<b>{eur(-flow.left)}</b></li>}</ul>
          </div>
        )}

        {months && (
          <div className="ar-months">
            <h3>Ako sa výsledok mení cez rok <small>(pred splátkou, základný scenár)</small></h3>
            <div className="ar-mbars" style={{ '--payk': pay ? Math.min(1, pay.payment / mMax) : 0 }}>
              {months.map((m) => <div key={m.label} className={`ar-m${pay && m.value < pay.payment ? ' low' : ''}`}><i style={{ height: `${Math.max(3, (m.value / mMax) * 100)}%` }} title={`${m.label}: ${eur(m.value)}`} /><span>{m.label}</span></div>)}
              {pay && <em className="ar-payline"><span>splátka {eur(pay.payment)}</span></em>}
            </div>
            <p className="ar-sub">Sezónny profil bytu v centre Bratislavy (leto a december vyššie, január a február nižšie). Zelené mesiace pokryjú splátku, oranžové ju dorovnáte z letných mesiacov.</p>
          </div>
        )}

        {sc.length > 0 && (
          <div className="ar-tablewrap"><table className="ar-table">
            <thead><tr><th>Krátkodobý prenájom, mesačne</th>{sc.map((k) => <th key={k}>{calc.str[k].label}</th>)}</tr></thead>
            <tbody>
              <tr><td>Cena za obsadenú noc</td>{sc.map((k) => <td key={k}>{eur(calc.str[k].adr)}</td>)}</tr>
              <tr><td>Obsadenosť</td>{sc.map((k) => <td key={k}>{Math.round(calc.str[k].occupancy)}{NB}%</td>)}</tr>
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
      <footer className="ar-foot"><img src="/assets/logo-transparent.png" alt="LIVE-IN International" width="96" height="42" /><span>Správa krátkodobých prenájmov · <a href="https://live-in.international">live-in.international</a></span></footer>
    </main>
  )
}
