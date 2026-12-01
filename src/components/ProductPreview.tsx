import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { search } from '../lib/cinedna'
import { PREVIEW_QUESTIONS, retrievalTrace } from '../lib/retrievalTrace'
import { useInView } from '../lib/useInView'
import { landDots } from '../lib/worldDots'

const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Ticks while the element is on screen; frozen at 0 for reduced motion. */
function useTicker(ms: number) {
  const [ref, inView] = useInView<HTMLDivElement>(0.2, false)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (!inView || reduceMotion()) return
    const id = window.setInterval(() => setTick((t) => t + 1), ms)
    return () => window.clearInterval(id)
  }, [inView, ms])
  return [ref, tick] as const
}

function Browser({ url, children }: { url: string; children: ReactNode }) {
  return (
    <div className="pv" aria-hidden="true">
      <div className="pv-bar"><span className="lights"><i /><i /><i /></span><span className="pv-url mono">{url}</span></div>
      <div className="pv-body">{children}</div>
    </div>
  )
}

const CINE_QUERIES = ['slow burn dark mystery without romance', 'funny indian movie with twists', 'something like Interstellar but darker', 'beautiful cinematic world building']

function CinePreview() {
  const [ref, tick] = useTicker(140)
  const cycle = 46
  const qi = Math.floor(tick / cycle) % CINE_QUERIES.length
  const step = tick % cycle
  const query = CINE_QUERIES[qi]
  const typed = query.slice(0, Math.min(query.length, step * 2))
  const done = typed.length === query.length
  const { results } = useMemo(() => search(query, 3), [query])
  return (
    <div ref={ref}>
      <Browser url="cinedna · /api/search">
        <div className="pv-search mono">{reduceMotion() ? query : typed}<i className={done ? '' : 'caret'} /></div>
        <ul className="pv-results">
          {results.map((r, i) => (
            <li key={r.movie.title} className={done || reduceMotion() ? 'in' : ''} style={{ transitionDelay: `${i * 90}ms` }}>
              <b>{r.movie.title}</b>
              <i><em style={{ width: `${r.score}%` }} /></i>
              <span className="mono">{r.score.toFixed(0)}</span>
            </li>
          ))}
        </ul>
      </Browser>
    </div>
  )
}

// Real rounds from Whereabout's committed atlas.json: the photo's true place, Atlas's
// guess and its confidence. Picked to span a hit, near misses, and an honest big miss.
const WHERE_ROUNDS = [
  { truth: 'Albi, France', at: [2.148, 43.927], guess: 'Toulouse, FR', g: [1.444, 43.604], p: 0.76 },
  { truth: 'Ulan Bator, Mongolia', at: [106.898, 47.919], guess: 'Tsetserleg, MN', g: [101.454, 47.475], p: 0.58 },
  { truth: 'Ushuaia, Argentina', at: [-68.309, -54.809], guess: 'Stanley, FK', g: [-57.857, -51.694], p: 0.86 },
  { truth: 'Port Louis, Mauritius', at: [57.503, -20.162], guess: 'Port Louis, MU', g: [57.499, -20.162], p: 0.29 },
  { truth: 'Aleppo, Syria', at: [37.162, 36.2], guess: 'Monastir, TN', g: [10.826, 35.778], p: 0.26 },
] as const

/** Great-circle distance in km. */
function haversineKm([lng1, lat1]: readonly number[], [lng2, lat2]: readonly number[]) {
  const r = Math.PI / 180
  const h = Math.sin(((lat2 - lat1) * r) / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(((lng2 - lng1) * r) / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(h))
}

// Equirectangular, one unit per degree, 78°N to 58°S.
const px = ([lng, lat]: readonly number[]) => [lng + 180, 78 - lat] as const
const fmtKm = (km: number, final: boolean) => (final && km < 1 ? '<1' : Math.round(km).toLocaleString('en-US'))

function WherePreview() {
  const [ref, tick] = useTicker(120)
  const cycle = 50
  const still = reduceMotion()
  const ri = Math.floor(tick / cycle) % WHERE_ROUNDS.length
  const step = still ? cycle - 1 : tick % cycle
  const round = WHERE_ROUNDS[ri]
  const km = haversineKm(round.at, round.g)
  const guessed = step >= 8
  const revealed = step >= 18
  const counted = Math.min(1, Math.max(0, (step - 20) / 10))
  const [gx, gy] = px(round.g)
  const [tx, ty] = px(round.at)
  const lift = Math.min(28, Math.hypot(tx - gx, ty - gy) * 0.35)
  const arc = `M${gx},${gy} Q${(gx + tx) / 2},${(gy + ty) / 2 - lift} ${tx},${ty}`
  return (
    <div ref={ref}>
      <Browser url={`playwhereabout · round ${ri + 1} / 5`}>
        <div className="pv-where">
          <div className="pv-clue-top mono"><span>You vs. Atlas</span><span>{revealed ? 'Revealed' : guessed ? 'Atlas pinned' : 'Atlas is looking…'}</span></div>
          <svg className="pv-map" viewBox="0 0 360 136" preserveAspectRatio="xMidYMid meet">
            <g className="pv-land">{landDots.map(([lng, lat]) => <circle key={`${lng},${lat}`} cx={lng + 180} cy={78 - lat} r={1.3} />)}</g>
            {!guessed && <line className="pv-scan" x1={(step / 8) * 360} x2={(step / 8) * 360} y1={0} y2={136} />}
            {revealed && <path key={`arc${ri}`} className="pv-arc" d={arc} pathLength={1} />}
            {guessed && <rect key={`g${ri}`} className="pv-pin-atlas" x={gx - 3.2} y={gy - 3.2} width={6.4} height={6.4} transform={`rotate(45 ${gx} ${gy})`} />}
            {revealed && <g key={`t${ri}`} className="pv-pin-truth"><circle className="pv-ring" cx={tx} cy={ty} r={4} /><circle cx={tx} cy={ty} r={3.2} /></g>}
          </svg>
          <div className="pv-where-foot">
            <p className={`mono ${guessed ? 'in' : ''}`}><i className="pv-key-atlas" />Atlas · {round.guess} <span>{Math.round(round.p * 100)}% sure</span></p>
            <p className={`mono ${revealed ? 'in' : ''}`}><i className="pv-key-truth" />Truth · {round.truth}</p>
            <b className={`pv-km ${revealed ? 'in' : ''}`}>{fmtKm(km * counted, counted === 1)}<small> km</small></b>
          </div>
        </div>
      </Browser>
    </div>
  )
}

const CLUES = ['Story · a farmer-pilot leaves his family behind', 'Director · known for bending time on screen', 'Character · a robot named TARS']

function CluesPreview() {
  const [ref, tick] = useTicker(450)
  const step = tick % 16
  const shown = reduceMotion() ? 3 : Math.min(3, 1 + Math.floor(step / 4))
  const points = [300, 200, 100][shown - 1]
  const solved = step >= 13
  return (
    <div ref={ref}>
      <Browser url="three-clues · room K7QD2X">
        <div className="pv-clues">
          <div className="pv-clue-top mono"><span>Round 2 / 5</span><span>{solved ? 'Solved' : `${points} pts`}</span></div>
          <div className="pv-timer"><i style={{ transform: `scaleX(${solved ? 0 : 1 - (step % 4) / 4})` }} /></div>
          {CLUES.map((c, i) => <p key={c} className={i < shown ? 'in' : ''}>{c}</p>)}
          <div className={`pv-answer mono ${solved ? 'solved' : ''}`}>{solved ? 'Interstellar  +100' : '_ _ _ _ _ _ _ _ _ _ _ _'}</div>
        </div>
      </Browser>
    </div>
  )
}

// The site's own assistant, run live: a question types out, then its real BM25
// query terms and top three sources appear, as in the assistant's retrieval trace.
function PortfolioPreview() {
  const [ref, tick] = useTicker(140)
  const cycle = 46
  const query = PREVIEW_QUESTIONS[Math.floor(tick / cycle) % PREVIEW_QUESTIONS.length]
  const step = tick % cycle
  const typed = reduceMotion() ? query : query.slice(0, Math.min(query.length, step * 2))
  const done = typed.length === query.length
  const { terms, rows } = useMemo(() => retrievalTrace(query), [query])
  return (
    <div ref={ref}>
      <Browser url="sugianand.vercel.app · ask">
        <div className="pv-search mono">{typed}<i className={done ? '' : 'caret'} /></div>
        <div className={`pv-terms mono ${done ? 'in' : ''}`}>{terms.map((t) => <span key={t}>{t}</span>)}</div>
        <ul className="pv-results pv-sources">
          {rows.map((r, i) => (
            <li key={r.label} className={done ? 'in' : ''} style={{ transitionDelay: `${i * 90}ms` }}>
              <b>{r.label}</b>
              <i><em style={{ width: `${r.width}%` }} /></i>
              <span className="mono">{r.score.toFixed(1)}</span>
            </li>
          ))}
        </ul>
      </Browser>
    </div>
  )
}

export function ProductPreview({ id }: { id: string }) {
  if (id === 'whereabout') return <WherePreview />
  if (id === 'cinedna') return <CinePreview />
  if (id === 'three-clues') return <CluesPreview />
  if (id === 'portfolio') return <PortfolioPreview />
  return null
}
