'use client'
import { useMemo, useState, useEffect } from 'react'
import { unitCalc, defaultRental, DEFAULT_ASSUMPTIONS, PROJECTS } from '@/lib/arteria'
import { ArteriaArt, ArteriaNav } from '@/components/ArteriaFx'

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
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const Deco = ({ c }) => (
  <svg className="ar-deco" viewBox="0 0 240 240" aria-hidden="true"><g fill="none" stroke={c} strokeLinecap="round"><path d="M-20 200 L150 30" strokeWidth="16" opacity=".55" /><path d="M30 230 L200 60" strokeWidth="8" opacity=".6" /><path d="M80 250 L250 80" strokeWidth="26" opacity=".35" /><circle cx="176" cy="64" r="52" strokeWidth="2" opacity=".7" /><circle cx="176" cy="64" r="22" strokeWidth="2" opacity=".55" /></g></svg>
)
/** Číselný vstup so sklenenou páčkou: hodnotu možno napísať aj posúvať. Prázdne pole = východzia hodnota. */
function Dial({ label, value, onChange, min, max, step, unit, hint, auto, def, fmt = (x) => x }) {
  const shown = value === '' || value == null ? String(def) : String(value)
  const n = num(shown), v = clamp(Number.isFinite(n) ? n : min, min, max)
  return (
    <div className="ar-dial">
      <div className="ar-dial-top"><span className="ar-dial-l">{label}</span><span className="ar-dial-v"><input inputMode="decimal" aria-label={label} value={shown} onChange={(e) => onChange(e.target.value)} /><em>{unit}</em></span></div>
      <input type="range" aria-label={`${label}, posuvník`} min={min} max={max} step={step} value={v} style={{ '--pct': `${((v - min) / (max - min)) * 100}%` }} onChange={(e) => onChange(String(e.target.value))} />
      <div className="ar-dial-foot"><small>{hint}</small>{auto && value !== '' && value != null ? <button type="button" onClick={() => onChange('')}>↺ východzie {fmt(def)}</button> : null}</div>
    </div>
  )
}

/** Investičná kalkulačka ARTERIA Living (Cintorínska, Bratislava) pre investorov: budova s jednotkami, hypotéka a odhad výnosu z krátkodobého prenájmu. */
export default function ArteriaInvestor({ units: raw, updated, initial }) {
  const units = useMemo(() => raw.map((u) => ({ ...u, project: 'arteria', presale_price: Number(u.presale_price), area_interior: Number(u.area_interior) })), [raw])
  const [sel, setSel] = useState(() => (units.find((u) => u.code === initial && u.status !== 'sold') || units.find((u) => u.status === 'free') || units[0] || {}).code)
  const unit = units.find((u) => u.code === sel)
  const [bld, setBld] = useState(unit ? unit.building : 'C2'), [view, setView] = useState('budova')
  const [kind, setKind] = useState('all'), [maxP, setMaxP] = useState(''), [showSold, setShowSold] = useState(false)
  const [equityPct, setEquityPct] = useState('20'), [rate, setRate] = useState(String(DEFAULT_ASSUMPTIONS.rate_pct)), [years, setYears] = useState(String(DEFAULT_ASSUMPTIONS.years))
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
  const bsum = useMemo(() => [...new Set(units.map((u) => u.building))].sort().map((b) => {
    const us = units.filter((u) => u.building === b), fr = us.filter((u) => u.status === 'free')
    const ar = us.map((u) => u.area_interior), pr = fr.map((u) => u.presale_price)
    return { b, n: us.length, free: fr.length, layouts: [...new Set(us.map((u) => u.layout))], a1: Math.floor(Math.min(...ar)), a2: Math.ceil(Math.max(...ar)), from: pr.length ? Math.min(...pr) : null, to: pr.length ? Math.max(...pr) : null, floors: [...new Set(us.map((u) => u.floor_label))].length }
  }), [units])
  if (!unit || !res) return <main className="ar"><p className="ar-note">Zatiaľ nie sú k dispozícii žiadne jednotky.</p></main>

  const dflt = defaultRental(unit)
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
      <ArteriaArt />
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
          <nav className="ar-jump ar-noprint" aria-label="Skok na časť stránky">
            <a href="#ar-how">Ako kalkulačku používať</a><a href="#ar-pick">Vybrať jednotku</a><a href="#ar-about">O projekte</a><a href="#ar-terms">Vysvetlenie pojmov</a>
          </nav>
        </div>
      </section>

      <ArteriaNav />

      <section className="ar-card ar-how ar-noprint" id="ar-how" aria-label="Ako kalkulačku používať">
        <Deco c="#b7a4b3" />
        <h2>Ako kalkulačku používať</h2>
        <p className="ar-sub">Trvá to minútu. Nič sa neukladá, odkaz na vašu jednotku si môžete poslať alebo vytlačiť.</p>
        <ol className="ar-steps">
          <li><b>1</b><div><h3>Vyberte jednotku</h3><p>V zobrazení <em>Budova</em> ťuknite na políčko. Každé políčko je jedna jednotka a čím je širšie, tým je byt väčší. Prepnite na <em>Zoznam</em> a môžete filtrovať podľa typu alebo ceny. Rezervované a predané jednotky vybrať nejde.</p></div></li>
          <li><b>2</b><div><h3>Pozrite si výsledok</h3><p>Veľké číslo v tmavom paneli hovorí, koľko vám mesačne zostane po zaplatení hypotéky. Ak je číslo červené so znamienkom mínus, z prenájmu sa splátka nepokryje a rozdiel doplácate z vlastných peňazí.</p></div></li>
          <li><b>3</b><div><h3>Upravte predpoklady</h3><p>Kalkulačka sa otvorí s východzími hodnotami: cena za noc okolo 79 € pri menších a okolo 91 € pri väčších bytoch, obsadenosť okolo 75 %. Podiel vlastných zdrojov, úrok, splatnosť, obsadenosť a cenu za noc môžete napísať, alebo ich posúvať páčkou. Všetko sa hneď prepočíta a tlačidlo „východzie“ vráti pôvodnú hodnotu.</p></div></li>
          <li><b>4</b><div><h3>Porovnajte a uložte</h3><p>Tabuľka porovnáva tri scenáre (opatrnejší, základný, optimistickejší), graf ukazuje rozdiel medzi mesiacmi. Odkaz na jednotku skopírujete tlačidlom, ostatné jednotky si porovnáte tým, že si vyberiete ďalšiu.</p></div></li>
        </ol>
      </section>

      <section className="ar-card ar-about ar-noprint" id="ar-about" aria-label="O projekte">
        <Deco c="#aebdc4" />
        <div className="ar-eyebrow">O projekte</div>
        <h2>ARTERIA Living na Cintorínskej</h2>
        <div className="ar-about-grid">
          <div className="ar-about-text">
            <p>ARTERIA Living je nový rezidenčný projekt v centre Bratislavy, na Cintorínskej ulici, len pár krokov od Kamenného námestia a hotela Kyjev. Je súčasťou postupnej obnovy tejto časti historického centra a developer pri rekonštrukcii dbá na zachovanie pôvodného charakteru zástavby.</p>
            <p>Prvá etapa pozostáva z troch budov, ktoré v kalkulačke nájdete pod označením {bsum.map((x) => x.b).join(', ')}. Ide o apartmány a byty od {stats.a1} do {stats.a2}{NB}m² v dvoch prevedeniach: so zariadením alebo v štandarde. Pri zariadených jednotkách je vybavenie už v cene.</p>
            <p>Jednotky teraz ponúka developer v predpredaji <b>Friends &amp; Family</b>, teda za zvýhodnené ceny ešte pred spustením oficiálneho predaja. Verejnosti sa ponuka otvára v roku 2027. Ceny sú s DPH a developer si vyhradzuje právo ich zmeniť. O predaji a podmienkach kúpy rozhoduje developer, táto stránka slúži len na odhad, ako by sa jednotka správala ako investícia.</p>
            <p>Kalkulačka počíta s tým, že byt prenajímate krátkodobo (Airbnb, Booking a podobné portály) a o prevádzku sa stará LIVE-IN: ubytovanie hostí, upratovanie, ceny, komunikácia a mesačné vyúčtovanie. Za správu platíte {P.management_pct}{NB}% z príjmu, čo je zvýhodnená sadzba pre investorov tohto projektu (bežná sadzba je 17{NB}%).</p>
          </div>
          <ul className="ar-bcards">
            {bsum.map((x) => (
              <li key={x.b} style={{ '--acc': ACCENT[x.b] || '#ccc' }}>
                <i aria-hidden="true" /><div><b>Budova {x.b}</b><span>{x.n} jednotiek, {x.free} voľných</span><span>{x.layouts.join(', ')} · {x.a1}–{x.a2}{NB}m² · {x.floors} podlaží</span>{x.from != null && <span>{x.from === x.to ? eur(x.from) : `${eur(x.from)} až ${eur(x.to)}`}</span>}</div>
              </li>
            ))}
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

        <div className="ar-inputs ar-dials ar-noprint">
          <Dial label="Vlastné zdroje" unit="%" min={10} max={100} step={1} value={equityPct} onChange={setEquityPct} def={20} hint="zvyšok je hypotéka" />
          <Dial label="Úrok hypotéky" unit="% p. a." min={0.5} max={9} step={0.1} value={rate} onChange={setRate} def={4} hint="predpoklad, nie ponuka banky" />
          <Dial label="Splatnosť" unit="rokov" min={5} max={40} step={1} value={years} onChange={setYears} def={30} hint="dĺžka hypotéky" />
          <Dial label="Obsadenosť" unit="%" min={30} max={100} step={1} value={occ} onChange={setOcc} def={dflt.occupancy} auto fmt={(x) => `${x} %`} hint={`východzie ${dflt.occupancy} %, podiel obsadených nocí`} />
          <Dial label="Cena za noc" unit="€" min={40} max={200} step={1} value={adr} onChange={setAdr} def={dflt.adr} auto fmt={(x) => `${x} €`} hint={`východzie ${dflt.adr} € podľa veľkosti bytu`} />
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
          <div className="ar-plain">
            <b>Čo to znamená v praxi</b>
            <p>Pri jednotke {unit.code} by byt v základnom scenári priniesol z prenájmu zhruba {eur(flow.income)} mesačne. Z toho odíde {eur(flow.seg.filter((s) => s.k === 'ops').reduce((t, s) => t + s.v, 0))} na správu, DPH, upratovanie a prevádzku a {eur(flow.seg.filter((s) => s.k === 'own').reduce((t, s) => t + s.v, 0))} na náklady majiteľa (energie, fond opráv, poistenie, daň, všetko ako odhad).{pay ? ` Splátka hypotéky je ${eur(pay.payment)}.` : ''} {flow.left >= 0 ? `Vám tak mesačne zostane približne ${eur(flow.left)}` : `Na splátku vám mesačne chýba približne ${eur(-flow.left)}, ktoré by ste doplácali z vlastných peňazí`}{base && base.cash_on_cash_pct != null ? `, čo je ${pct(base.cash_on_cash_pct)} ročne z ${eur(base.equity)}, ktoré do bytu vložíte vlastných.` : '.'} V skutočnosti sa mesiace líšia, v lete a v decembri býva viac, v januári a februári menej (graf nižšie).</p>
          </div>
        )}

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
          <li>Krátkodobý prenájom (Airbnb a podobné portály) so správou LIVE-IN: správa {P.management_pct} % (zvýhodnená sadzba pre investorov tohto projektu), DPH 5 %, softvér 50 € mesačne, upratovanie na pobyt, 30-dňový mesiac.</li>
          <li>Východzia cena za noc je okolo 79 € pri menších a okolo 91 € pri väčších bytoch a obsadenosť okolo 75 % (predpoklad LIVE-IN podľa skúseností s bytmi v centre Bratislavy, nie záruka). Tri scenáre sa líšia obsadenosťou a cenou ({sc.map((k) => `${calc.str[k].label.toLowerCase()} ${Math.round(calc.str[k].occupancy)} %`).join(', ')}).</li>
          <li>Náklady kúpy (1 % právne a administratívne, 1 % rezerva), energie, fond opráv, poistenie a daň sú odhad. {unit.furnished ? '' : 'Zariadenie je doplnené odhadom 450 €/m² interiéru. '}Skutočné hodnoty potvrdí developer, banka a správca budovy.</li>
          <li>Výsledok je pred daňou z príjmu a bez prípadného vrátenia DPH. Úrok 4 % p. a. je predpoklad, nie ponuka banky.</li>
        </ul>
        <p className="ar-disc">Ide o orientačný odhad podľa historických výsledkov portfólia LIVE-IN, nie o záruku výnosu ani záväznú ponuku. {P.prices_note} Stav jednotiek k {updated ? new Date(updated).toLocaleDateString('sk-SK') : 'dnešku'}.</p>
      </section>
      <section className="ar-card ar-terms ar-noprint" id="ar-terms" aria-label="Vysvetlenie pojmov">
        <Deco c="#dccb97" />
        <h2>Čo jednotlivé čísla znamenajú</h2>
        <p className="ar-sub">Rozkliknite pojem. Vysvetľujeme ho jednoducho a s ohľadom na to, ako to funguje v praxi.</p>
        <div className="ar-faq">
          {[
            ['Celková investícia', 'Cena jednotky z cenníka, k nej náklady kúpy (odhad 1 % na právne služby a 1 % rezerva) a pri byte v štandarde bez zariadenia aj odhad nákladov na zariadenie. Je to suma, ktorú v súčte potrebujete mať, aby bol byt pripravený na prenájom.'],
            ['Vlastné zdroje a hypotéka', 'Vlastné zdroje sú peniaze, ktoré dáte z vlastného. Zvyšok požičia banka. Predvolene počítame 20 % vlastných zdrojov a 80 % hypotéky, v poli „Vlastné zdroje“ si to môžete zmeniť. Podmienky úveru určuje banka a posúdi vás individuálne.'],
            ['Splátka hypotéky', 'Mesačná splátka úveru pri zadanom úroku a splatnosti. Predvolene 4 % ročne na 30 rokov. Ide o predpoklad na výpočet, nie o ponuku banky. Splátka sa skladá z úroku (cena úveru) a istiny (splácate vlastne svoj dlh, a tým rastie váš podiel v byte).'],
            ['Príjem z prenájmu', 'Obsadené noci v mesiaci krát cena za noc. Obsadenosť je podiel nocí, keď je byt obsadený, a cena za noc je priemer za obsadené noci. Oba údaje si môžete prepísať.'],
            ['Čistý výsledok ročne', 'Čo zostane z ročného príjmu po odpočítaní správy, DPH, upratovania, softvéru a nákladov majiteľa (energie, fond opráv, poistenie, daň, všetko ako odhad). Je to ešte pred splátkou hypotéky a pred daňou z príjmu.'],
            ['Po splátke mesačne', 'Čistý výsledok za mesiac mínus splátka hypotéky. Kladné číslo znamená, že sa byt „splácia sám“ a ešte zostane. Záporné znamená, že mesačne doplácate. Je to priemer za rok, skutočné mesiace sa líšia (graf).'],
            ['Ročný výnos z celej investície', 'Čistý výsledok za rok vydelený celkovou investíciou. Ukazuje, ako by byt vynášal, keby ste ho kupovali bez hypotéky.'],
            ['Ročný výnos z vlastných zdrojov', 'Čo vám za rok zostane po splátkach hypotéky vydelené vašimi vlastnými zdrojmi. Pozor: splátka zahŕňa aj istinu, ktorou splácate svoj úver, takže tento údaj je konzervatívnejší ako skutočný prínos pre váš majetok.'],
            ['Tri scenáre', 'Opatrnejší, základný a optimistickejší scenár sa líšia obsadenosťou a cenou za noc. Základný vychádza zo skúseností LIVE-IN s podobnými bytmi v centre Bratislavy. Žiadny z nich nie je záruka, trh a sezóna sa menia.'],
            ['Čo kalkulačka nerieši', 'Daň z príjmu, prípadné vrátenie DPH, zmeny cien energií, väčšie opravy, prázdne obdobie pred odovzdaním bytu a spustením prenájmu, ani to, ako sa vyvíja cena nehnuteľností. Výnos počíta od prvého dňa prenájmu.'],
          ].map(([q, t]) => <details key={q}><summary>{q}</summary><p>{t}</p></details>)}
        </div>
      </section>
      <footer className="ar-foot"><img src="/assets/logo-transparent.png" alt="LIVE-IN International" width="96" height="42" /><span>Správa krátkodobých prenájmov · <a href="https://live-in.international">live-in.international</a></span></footer>
    </main>
  )
}
