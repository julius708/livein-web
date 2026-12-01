// Ilustrácia bloku na Cintorínskej: tri budovy (C2, C4, C8) vo farbách cenníka, rozsvietené okná a ulica. Čisté SVG, bez obrázkov.
const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }
const B = [
  { id: 'C2', x: 70, w: 360, floors: 5, cols: 8, acc: '#b7a4b3' },
  { id: 'C4', x: 446, w: 232, floors: 5, cols: 5, acc: '#dccb97' },
  { id: 'C8', x: 694, w: 410, floors: 8, cols: 8, acc: '#aebdc4' },
]
const FH = 38, BASE = 338

function Windows({ b, seed }) {
  const out = []
  const gap = (b.w - 28) / b.cols
  for (let f = 0; f < b.floors; f++) for (let c = 0; c < b.cols; c++) {
    const x = b.x + 14 + c * gap + (gap - 20) / 2, y = BASE - (f + 1) * FH + 9
    const lit = rnd(seed + f * 17 + c * 5) > 0.55
    const tw = lit && rnd(seed + f + c * 31) > 0.82
    out.push(<path key={`${f}-${c}`} className={lit ? (tw ? 'ar-win lit tw' : 'ar-win lit') : 'ar-win'} d={`M${x} ${y + 22}V${y + 8}a10 8 0 0 1 20 0V${y + 22}Z`} style={tw ? { animationDelay: `${(rnd(seed + c) * 5).toFixed(2)}s` } : undefined} />)
  }
  return out
}

export default function ArteriaSkyline() {
  return (
    <div className="ar-sky" aria-hidden="true">
      <svg viewBox="0 0 1180 400" preserveAspectRatio="xMidYMax slice" role="img">
        <defs>
          <linearGradient id="skyg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0c2418" /><stop offset="1" stopColor="#1d5238" /></linearGradient>
          <radialGradient id="moon" cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#ffb27a" stopOpacity=".55" /><stop offset="1" stopColor="#ffb27a" stopOpacity="0" /></radialGradient>
          <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".35" /></linearGradient>
        </defs>
        <rect width="1180" height="400" fill="url(#skyg)" />
        <circle cx="980" cy="80" r="150" fill="url(#moon)" />
        <circle cx="980" cy="80" r="26" fill="#ffd9bd" opacity=".9" />
        {B.map((b, i) => {
          const h = b.floors * FH, top = BASE - h
          return (
            <g key={b.id}>
              <rect x={b.x} y={top} width={b.w} height={h} fill={b.acc} />
              <rect x={b.x} y={top} width={b.w} height={h} fill="#0f2a1e" opacity=".58" />
              <rect x={b.x} y={top} width={b.w} height={h} fill="url(#fade)" />
              <rect x={b.x - 6} y={top - 10} width={b.w + 12} height="10" fill={b.acc} opacity=".85" />
              {b.id === 'C8' ? <rect x={b.x + 40} y={top - 34} width={b.w - 80} height="24" fill={b.acc} opacity=".7" /> : <path d={`M${b.x + 14} ${top - 10}L${b.x + b.w / 2} ${top - 44}L${b.x + b.w - 14} ${top - 10}Z`} fill={b.acc} opacity=".72" />}
              <Windows b={b} seed={i * 101 + 7} />
              <rect x={b.x + b.w / 2 - 14} y={BASE - 30} width="28" height="30" rx="14" fill="#0c2418" />
              <text x={b.x + b.w / 2} y={top - 56 - (b.id === 'C8' ? -8 : 0)} textAnchor="middle" className="ar-sky-label">{b.id}</text>
            </g>
          )
        })}
        <rect y={BASE} width="1180" height="62" fill="#0a1d13" />
        <rect y={BASE} width="1180" height="3" fill="#F46D16" opacity=".9" />
        <text x="590" y={BASE + 38} textAnchor="middle" className="ar-sky-street">CINTORÍNSKA</text>
      </svg>
    </div>
  )
}
