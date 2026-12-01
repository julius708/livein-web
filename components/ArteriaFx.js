'use client'
import { useEffect, useRef, useState } from 'react'

/** Abstraktné pozadie stránky: plynulé „tepny“, šikmé pásy (ako v logu ARTERIA) a kruhy. Jemný posun podľa skrolovania, vypne sa pri znížení pohybu. */
export function ArteriaArt() {
  const ref = useRef(null)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let raf = 0
    const on = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => ref.current && ref.current.style.setProperty('--sy', String(window.scrollY))) }
    on(); window.addEventListener('scroll', on, { passive: true })
    return () => { window.removeEventListener('scroll', on); cancelAnimationFrame(raf) }
  }, [])
  return (
    <div className="ar-art" ref={ref} aria-hidden="true">
      <svg viewBox="0 0 1600 1400" preserveAspectRatio="xMidYMin slice">
        <defs>
          <linearGradient id="arA" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#b7a4b3" /><stop offset=".55" stopColor="#F46D16" stopOpacity=".8" /><stop offset="1" stopColor="#dccb97" /></linearGradient>
          <linearGradient id="arB" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor="#aebdc4" /><stop offset="1" stopColor="#2fa56a" stopOpacity=".7" /></linearGradient>
          <linearGradient id="arC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".85" /><stop offset="1" stopColor="#fff" stopOpacity=".1" /></linearGradient>
        </defs>
        <g className="ar-art-1" fill="none" strokeLinecap="round">
          <path d="M-120 330 C 260 90, 560 560, 940 330 S 1480 150, 1740 400" stroke="url(#arA)" strokeWidth="78" opacity=".34" />
          <path d="M-140 700 C 220 520, 640 900, 980 690 S 1500 560, 1760 780" stroke="url(#arB)" strokeWidth="110" opacity=".26" />
          <path d="M-100 1080 C 300 920, 560 1240, 960 1060 S 1420 940, 1720 1130" stroke="url(#arA)" strokeWidth="64" opacity=".24" />
        </g>
        <g className="ar-art-2" transform="rotate(-18 1250 300)">
          <rect x="1010" y="-120" width="46" height="760" rx="23" fill="url(#arC)" opacity=".7" />
          <rect x="1100" y="-120" width="84" height="760" rx="42" fill="url(#arC)" opacity=".55" />
          <rect x="1226" y="-120" width="30" height="760" rx="15" fill="#F46D16" opacity=".28" />
          <rect x="1300" y="-120" width="120" height="760" rx="60" fill="url(#arC)" opacity=".4" />
        </g>
        <g className="ar-art-3" fill="none" stroke="#173E2C">
          <circle cx="210" cy="1000" r="110" opacity=".16" />
          <circle cx="210" cy="1000" r="190" opacity=".12" />
          <circle cx="210" cy="1000" r="280" opacity=".09" />
          <circle cx="210" cy="1000" r="390" opacity=".06" />
          <circle cx="1390" cy="860" r="150" stroke="#b7a4b3" strokeWidth="2" opacity=".5" />
          <circle cx="1390" cy="860" r="230" stroke="#b7a4b3" strokeWidth="1" opacity=".4" />
        </g>
        <g className="ar-art-3" fill="#173E2C" opacity=".18">
          {Array.from({ length: 6 }).flatMap((_, r) => Array.from({ length: 12 }).map((__, c) => <circle key={`${r}-${c}`} cx={1080 + c * 34} cy={1020 + r * 34} r="2.2" />))}
        </g>
        <circle cx="1210" cy="600" r="34" fill="#F46D16" opacity=".35" />
        <circle cx="300" cy="260" r="18" fill="#2fa56a" opacity=".3" />
      </svg>
    </div>
  )
}

const SECTIONS = [['ar-how', 'Návod'], ['ar-pick', 'Výber'], ['ar-calc', 'Výpočet'], ['ar-about', 'Projekt'], ['ar-terms', 'Pojmy']]

/** Plávajúca sklenená navigácia: objaví sa po úvode, zvýrazní aktuálnu časť a plynule prenesie na vybranú. */
export function ArteriaNav() {
  const [on, setOn] = useState(false), [cur, setCur] = useState('')
  useEffect(() => {
    const root = document.querySelector('.ar'); if (root) root.classList.add('rv-on')
    const sc = () => setOn(window.scrollY > 420)
    sc(); window.addEventListener('scroll', sc, { passive: true })
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) setCur(e.target.id) }), { rootMargin: '-35% 0px -55% 0px' })
    SECTIONS.forEach(([id]) => { const el = document.getElementById(id); if (el) io.observe(el) })
    const rv = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); rv.unobserve(e.target) } }), { rootMargin: '0px 0px -8% 0px', threshold: 0.04 })
    document.querySelectorAll('.ar-card, .ar-story').forEach((el) => rv.observe(el))
    return () => { window.removeEventListener('scroll', sc); io.disconnect(); rv.disconnect() }
  }, [])
  return (
    <nav className={`ar-nav ar-noprint${on ? ' on' : ''}`} aria-label="Navigácia stránky">
      {SECTIONS.map(([id, l]) => <a key={id} href={`#${id}`} className={cur === id ? 'cur' : ''}>{l}</a>)}
    </nav>
  )
}
