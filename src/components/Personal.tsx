import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { favorites, hobbies } from '../data'
import { trapTab } from '../lib/focusTrap'
import { swipeStep } from '../lib/swipe'
import { Reveal } from './effects'
import { SectionHead } from './Sections'

// Add a photo by setting `src` (e.g. '/broll/court.jpg' in public/), sized for the grid, and
// put a larger copy under /broll/full/ with the same name for the click-to-enlarge view.
// Frames without a `src` stay hidden, and the reel waits until at least one photo is in.
// `wide` is for landscape photos: the frame spans two columns, so the sides aren't cropped off.
type Frame = { caption: string; src?: string; alt?: string; wide?: boolean }
const frames: Frame[] = [
  { caption: 'ATV riding', src: '/broll/atv-riding.jpg', alt: 'First-person view from an ATV on a dirt trail, more ATVs parked by the woods ahead' },
  { caption: 'Hooping with the bois', src: '/broll/hooping.jpg', alt: 'Friends lining up a pickup basketball game on an outdoor court under a park hoop', wide: true },
  { caption: 'The bois', src: '/broll/the-bois.jpg', alt: 'Nine friends standing arm in arm in front of their ATVs, with mountains behind them', wide: true },
  { caption: 'Breakfast spread', src: '/broll/breakfast.jpg', alt: 'A table full of breakfast: a waffle with strawberries, eggs, sausages, tater tots, fruit bowls and coffee' },
  { caption: 'Milkshake run', src: '/broll/milkshakes.jpg', alt: 'Three milkshakes raised for a toast in a snack shop: one Oreo, two strawberry' },
  { caption: 'Chicken sandwich stop', src: '/broll/chicken-sandwich.jpg', alt: 'A fried chicken sandwich with slaw and cheese next to a cup of seasoned fries on newspaper-print paper' },
  { caption: 'ST5 finale in theaters', src: '/broll/stranger-things-finale.jpg', alt: 'The Stranger Things 5 logo glowing red on a movie theater screen at the series finale' },
  { caption: 'Chicago with the bois', src: '/broll/chicago-rooftop.jpg', alt: 'Ten friends lined up on a Chicago rooftop terrace, with downtown towers behind them', wide: true },
  { caption: 'Streets of Chicago', src: '/broll/chicago-streets.jpg', alt: 'Friends at a downtown Chicago intersection on Grand Avenue, glass towers rising overhead' },
  { caption: 'Mid-jumper' },
]

const shots = frames.filter((f): f is Frame & { src: string } => Boolean(f.src))
const fullSize = (src: string) => src.replace('/broll/', '/broll/full/')

/** One photo at a time, as large as the screen allows. Arrows step through the reel. */
function Lightbox({ index, onStep, onClose }: { index: number; onStep: (by: number) => void; onClose: () => void }) {
  const boxRef = useRef<HTMLDivElement>(null)
  const touch = useRef<{ x: number; y: number } | null>(null)
  const shot = shots[index]

  // Fetch the neighbours' large copies now, so stepping to them shows a photo, not a blank.
  useEffect(() => {
    for (const by of [1, -1]) new Image().src = fullSize(shots[(index + by + shots.length) % shots.length].src)
  }, [index])

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    boxRef.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      trapTab(e, boxRef.current)
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowRight') { e.preventDefault(); onStep(1) }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); onStep(-1) }
    }
    window.addEventListener('keydown', onKey)
    document.documentElement.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.documentElement.style.overflow = ''
      previous?.focus({ preventScroll: true })
    }
  }, [onClose, onStep])

  return createPortal(
    <div className="lb" role="dialog" aria-modal="true" aria-label={`Photo: ${shot.caption}`} onClick={onClose}>
      <div className="lb-box" ref={boxRef} tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        <div className="lb-bar mono">
          <span className="lb-caption" aria-live="polite">{shot.caption}</span>
          <button type="button" className="lb-close" onClick={onClose} aria-label="Esc, close photo"><span className="esc-hint">esc </span>✕</button>
        </div>
        <figure
          className="lb-figure"
          onTouchStart={(e) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY } }}
          onTouchEnd={(e) => {
            const start = touch.current
            touch.current = null
            if (!start || shots.length < 2) return
            const by = swipeStep(e.changedTouches[0].clientX - start.x, e.changedTouches[0].clientY - start.y)
            if (by) onStep(by)
          }}
        >
          <img key={shot.src} src={fullSize(shot.src)} alt={shot.alt ?? shot.caption} />
          {shots.length > 1 && (
            <>
              <button type="button" className="lb-step lb-prev" onClick={() => onStep(-1)} aria-label="Previous photo">←</button>
              <button type="button" className="lb-step lb-next" onClick={() => onStep(1)} aria-label="Next photo">→</button>
            </>
          )}
        </figure>
      </div>
    </div>,
    document.body,
  )
}

export function Personal() {
  const [open, setOpen] = useState<number | null>(null)
  const close = useCallback(() => setOpen(null), [])
  const step = useCallback((by: number) => setOpen((i) => (i === null ? i : (i + by + shots.length) % shots.length)), [])

  return (
    <section className="section personal" id="personal">
      <SectionHead index="05" kicker="Off-Screen" title="Life," accent="unscripted." note="The footage between the work: what I do when I'm not shipping code." />
      <div className="personal-grid">
        <Reveal className="hobbies">
          {hobbies.map(([name, text], n) => (
            <div key={name} className="hobby">
              <span className="mono">{String(n + 1).padStart(2, '0')}</span>
              <h3>{name}</h3>
              <p>{text}</p>
            </div>
          ))}
        </Reveal>
        <Reveal className="facts" delay={120}>
          <dl>
            {favorites.map(([k, v]) => (
              <div key={k}>
                <dt className="mono">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </Reveal>
      </div>

      {shots.length > 0 && (
        <Reveal className="reel">
          {shots.map((f, n) => (
            <figure key={f.caption} className={f.wide ? 'frame wide' : 'frame'}>
              <button type="button" className="frame-open" onClick={() => setOpen(n)} aria-label={`Enlarge photo: ${f.caption}`}>
                <img src={f.src} alt={f.alt ?? f.caption} loading="lazy" decoding="async" />
              </button>
              <figcaption>{f.caption}</figcaption>
            </figure>
          ))}
        </Reveal>
      )}
      {open !== null && <Lightbox index={open} onStep={step} onClose={close} />}
    </section>
  )
}
