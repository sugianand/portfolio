import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { PREVIEW_QUESTIONS, retrievalTrace } from '../lib/retrievalTrace'
import { useInView } from '../lib/useInView'
import { DEMOS } from '../lib/demos'
import { DemoVideo } from './DemoVideo'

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
  if (DEMOS[id]) return <DemoVideo {...DEMOS[id]} />
  if (id === 'portfolio') return <PortfolioPreview />
  return null
}
