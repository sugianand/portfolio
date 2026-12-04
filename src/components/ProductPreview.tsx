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

// Real cards from the game's movie deck (lib/movie-bank.ts) and its scoring: solving on
// clue 1, 2 or 3 earns 300, 200 or 100. Guesses stay hidden until the reveal, as in the
// game, and "interstelar" shows the typo-tolerant matcher at work. `at` is the tick a guess
// lands; stage follows from it.
const PLAYERS = ['Ria', 'Dev', 'Sam', 'Kai'] as const
type Guess = { who: (typeof PLAYERS)[number]; at: number; text: string; ok: boolean }
const CLUE_ROUNDS: { round: number; title: string; meta: string; clues: readonly string[]; guesses: Guess[] }[] = [
  {
    round: 2, title: 'Interstellar', meta: '2014 · English',
    clues: [
      'A farmer decodes strange patterns in his daughter’s room and finds a secret space program.',
      'Explorers travel through a wormhole to find a home for humanity, while time passes differently.',
      'Cooper leaves Murph behind and pilots a mission with the robots TARS and CASE.',
    ],
    guesses: [
      { who: 'Dev', at: 9, text: 'Gravity', ok: false },
      { who: 'Ria', at: 20, text: 'interstelar', ok: true },
      { who: 'Dev', at: 33, text: 'Interstellar', ok: true },
      { who: 'Sam', at: 37, text: 'Ad Astra', ok: false },
    ],
  },
  {
    round: 3, title: '3 Idiots', meta: '2009 · Hindi',
    clues: [
      'Two former classmates search for a friend whose identity was never quite what it seemed.',
      'Three engineering students clash with an unforgiving college director and a culture of rote learning.',
      'Rancho, Farhan, and Raju study under “Virus” in the film associated with “All is well.”',
    ],
    guesses: [
      { who: 'Kai', at: 10, text: 'Three Idiots', ok: true },
      { who: 'Ria', at: 18, text: 'Taare Zameen Par', ok: false },
      { who: 'Sam', at: 24, text: '3 Idiots', ok: true },
      { who: 'Ria', at: 35, text: '3 idiots', ok: true },
    ],
  },
  {
    round: 4, title: 'Inception', meta: '2010 · English',
    clues: [
      'A specialist recruits a young architect for a mission built around a sleeping heir.',
      'The mission requires planting an idea instead of stealing one.',
      'A team enters dreams within dreams; a spinning top raises a final question.',
    ],
    guesses: [
      { who: 'Ria', at: 8, text: 'Tenet', ok: false },
      { who: 'Sam', at: 22, text: 'Inception', ok: true },
      { who: 'Kai', at: 25, text: 'Inception', ok: true },
      { who: 'Dev', at: 31, text: 'Shutter Island', ok: false },
    ],
  },
]
const CLUE_TICKS = 14
const stageAt = (t: number) => Math.min(2, Math.floor(t / CLUE_TICKS))
const START_SCORES: Record<string, number> = { Ria: 300, Dev: 400, Sam: 200, Kai: 300 }

/** Per round: each player's solving guess (if any), last wrong guess, and the scores going in. */
const CLUE_PLAN = (() => {
  const totals = { ...START_SCORES }
  return CLUE_ROUNDS.map((r) => {
    const before = { ...totals }
    const solve: Record<string, Guess & { pts: number }> = {}
    for (const g of r.guesses) if (g.ok && !solve[g.who]) solve[g.who] = { ...g, pts: (3 - stageAt(g.at)) * 100 }
    for (const [who, s] of Object.entries(solve)) totals[who] += s.pts
    return { ...r, before, after: { ...totals }, solve }
  })
})()

function CluesPreview() {
  const [ref, tick] = useTicker(150)
  const cycle = 62
  const still = reduceMotion()
  const ri = Math.floor(tick / cycle) % CLUE_PLAN.length
  const step = still ? cycle - 1 : tick % cycle
  const r = CLUE_PLAN[ri]
  const revealed = step >= CLUE_TICKS * 3
  const stage = revealed ? 3 : stageAt(step)
  const into = step - stage * CLUE_TICKS
  const clue = r.clues[Math.min(stage, 2)]
  const typed = still || revealed ? clue : clue.slice(0, into * 8)
  const landed = r.guesses.filter((g) => g.at <= step)
  const version = 212 + ri * 9 + landed.length + Math.min(stage, 3)
  const scores = revealed && step >= CLUE_TICKS * 3 + 4 ? r.after : r.before
  const ranked = [...PLAYERS].sort((a, b) => scores[b] - scores[a] || PLAYERS.indexOf(a) - PLAYERS.indexOf(b))
  const top = Math.max(...Object.values(r.after))
  return (
    <div ref={ref}>
      <Browser url={`three-clues · room K7QD2X · v${version}`}>
        <div className="pv-room">
          <div className="pv-clue-top mono"><span>Round {r.round} / 5</span><span>{revealed ? 'Reveal' : `Clue ${stage + 1} · ${(3 - stage) * 100} pts`}</span></div>
          <ol className="pv-strip mono">
            {[0, 1, 2].map((i) => (
              <li key={i} className={revealed || i < stage ? 'done' : i === stage ? 'live' : ''}>
                <span>Clue {i + 1}</span><b>{(3 - i) * 100}</b>
                {i === stage && !revealed && <i key={`${ri}-${i}`} className="pv-clock" style={{ animationDuration: `${CLUE_TICKS * 150}ms` }} />}
              </li>
            ))}
          </ol>
          <div className="pv-screen">
            {revealed
              ? <p key={`t${ri}`} className="pv-title"><b>{r.title}</b><span className="mono">{r.meta}</span></p>
              : <p key={`c${ri}-${stage}`}>{typed}{typed.length < clue.length && <i className="caret" />}</p>}
          </div>
          <ul className="pv-players" style={{ height: PLAYERS.length * 26 }}>
            {PLAYERS.map((who) => {
              const solved = r.solve[who] && r.solve[who].at <= step ? r.solve[who] : undefined
              const miss = [...landed].reverse().find((g) => g.who === who && !g.ok)
              const missFresh = miss && step - miss.at < 6 && !solved
              let status: ReactNode = <span className="pv-wait">thinking…</span>
              if (revealed) status = solved ? <span className="pv-ok">“{solved.text}” <b>+{solved.pts}</b></span> : <span className="pv-wait">missed</span>
              else if (solved) status = <span className="pv-lock">locked in · clue {stageAt(solved.at) + 1}</span>
              else if (missFresh) status = <span key={miss.at} className="pv-no">✕ not it</span>
              return (
                <li key={who} style={{ transform: `translateY(${ranked.indexOf(who) * 26}px)` }}>
                  <b>{who}</b>
                  {status}
                  <i><em style={{ width: `${(scores[who] / top) * 100}%` }} /></i>
                  <span className="mono">{scores[who]}</span>
                </li>
              )
            })}
          </ul>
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
