import { useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react'
import { profile } from '../data'
import { markIntroSeen } from '../lib/intro'
import { emit } from '../lib/store'

// The opening: drifting stars jump to light speed, a flash, the name in gold, then a
// second jump that lands on the site. Timings in ms from the start.
const WARP_END = 1600 // the first jump peaks and flashes
const TITLE_END = 3300 // the name holds until here, then the second jump
const EXIT = 650 // the second jump and the flash that fades onto the site

type Phase = 'warp' | 'title' | 'exit'
type Star = { x: number; y: number; z: number; pz: number; tint: number }

const EMBERS = Array.from({ length: 16 }, (_, i) => ({ left: (i * 37) % 100, delay: (i * 0.23) % 1.8, size: 2 + (i % 3) }))

/** Stars streaking past at warp speed, on a canvas behind the title. */
function useWarp(canvasRef: RefObject<HTMLCanvasElement | null>, phase: RefObject<{ name: Phase; at: number }>) {
  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    let w = 0
    let h = 0
    const size = () => {
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = w * dpr
      canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    size()
    window.addEventListener('resize', size)
    const count = w < 700 ? 420 : 800
    const spawn = (s: Partial<Star> = {}): Star => {
      const z = s.z ?? Math.random()
      return { x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z, pz: z, tint: Math.random() }
    }
    const stars = Array.from({ length: count }, () => spawn())
    const start = performance.now()
    let last = start
    let frame = 0

    // How fast the stars come at you, and how orange the light has turned, at a moment.
    const speedAt = (now: number) => {
      const { name, at } = phase.current
      const t = now - start
      if (name === 'warp') {
        const k = Math.min(1, Math.max(0, (t - 250) / (WARP_END - 250)))
        return { speed: 0.06 + 3.2 * k ** 2.4, heat: k }
      }
      if (name === 'title') return { speed: 0.05, heat: 0.15 }
      const k = Math.min(1, (now - at) / 400)
      return { speed: 0.05 + 5 * k ** 2, heat: 1 }
    }

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const { speed, heat } = speedAt(now)
      const [cx, cy] = [w / 2, h / 2]
      const focal = Math.max(w, h) * 0.5
      // A dark wash instead of a clear leaves short trails behind fast stars.
      ctx.fillStyle = `rgba(5, 6, 10, ${speed > 1 ? 0.35 : 0.9})`
      ctx.fillRect(0, 0, w, h)
      // The far end of the tunnel glows as the jump builds.
      if (heat > 0.05) {
        const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, focal * 0.6)
        glow.addColorStop(0, `rgba(255, 196, 120, ${0.22 * heat})`)
        glow.addColorStop(0.4, `rgba(90, 150, 255, ${0.08 * heat})`)
        glow.addColorStop(1, 'rgba(0, 0, 0, 0)')
        ctx.fillStyle = glow
        ctx.fillRect(0, 0, w, h)
      }
      ctx.lineCap = 'round'
      for (const s of stars) {
        s.pz = s.z
        s.z -= speed * dt
        if (s.z <= 0.02) {
          Object.assign(s, spawn({ z: 1 }))
          continue
        }
        const sx = cx + (s.x / s.z) * focal
        const sy = cy + (s.y / s.z) * focal
        if (sx < -50 || sx > w + 50 || sy < -50 || sy > h + 50) {
          Object.assign(s, spawn({ z: 1 }))
          continue
        }
        // The tail reaches back to where the star was a moment ago, longer at speed.
        const tail = Math.min(s.pz + speed * 0.06, 1)
        const px = cx + (s.x / tail) * focal
        const py = cy + (s.y / tail) * focal
        const near = 1 - s.z
        // Blue-white at rest, burning orange at the height of the jump.
        const warm = Math.min(1, heat * (0.5 + s.tint))
        const r = Math.round(150 + 105 * warm)
        const g = Math.round(200 - 40 * warm)
        const b = Math.round(255 - 165 * warm)
        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${0.25 + 0.75 * near})`
        ctx.lineWidth = 0.5 + near * 2.2
        ctx.beginPath()
        ctx.moveTo(px, py)
        ctx.lineTo(sx + 0.1, sy + 0.1)
        ctx.stroke()
      }
      frame = requestAnimationFrame(draw)
    }
    ctx.fillStyle = '#05060a'
    ctx.fillRect(0, 0, w, h)
    frame = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', size)
    }
  }, [canvasRef, phase])
}

/** The opening title sequence. It plays once a visit and any key, click, scroll or touch skips it. */
export function TitleCard({ onDone }: { onDone: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const phaseRef = useRef<{ name: Phase; at: number }>({ name: 'warp', at: 0 })
  const [phase, setPhase] = useState<Phase>('warp')
  const [first, last] = profile.name.toUpperCase().split(' ')
  useWarp(canvasRef, phaseRef)

  const go = (name: Phase) => {
    phaseRef.current = { name, at: performance.now() }
    setPhase(name)
  }

  useEffect(() => {
    markIntroSeen()
    document.documentElement.classList.add('intro-lock')
    const timers = [window.setTimeout(() => go('title'), WARP_END), window.setTimeout(() => go('exit'), TITLE_END)]
    return () => timers.forEach(clearTimeout)
  }, [])

  // Skipping goes straight to the landing. The skipping key is swallowed so it doesn't
  // also fire a site shortcut; once the landing starts, keys work as usual.
  useEffect(() => {
    if (phase === 'exit') return
    const skip = () => go('exit')
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault()
      e.stopImmediatePropagation()
      skip()
    }
    const opts = { passive: true } as const
    window.addEventListener('keydown', onKey, { capture: true })
    window.addEventListener('pointerdown', skip, opts)
    window.addEventListener('wheel', skip, opts)
    window.addEventListener('touchstart', skip, opts)
    return () => {
      window.removeEventListener('keydown', onKey, { capture: true })
      window.removeEventListener('pointerdown', skip)
      window.removeEventListener('wheel', skip)
      window.removeEventListener('touchstart', skip)
    }
  }, [phase])

  useEffect(() => {
    if (phase !== 'exit') return
    // The hero name starts gathering under the flash, so it's forming as the site appears.
    emit('intro-done')
    const timer = window.setTimeout(() => {
      document.documentElement.classList.remove('intro-lock')
      onDone()
    }, EXIT)
    return () => window.clearTimeout(timer)
  }, [phase, onDone])

  return (
    <div className={`intro is-${phase}`} aria-hidden="true">
      <canvas ref={canvasRef} className="intro-stars" />
      <div className="intro-title">
        <p className="intro-name">
          <span className="intro-depth">{first}</span>
          <span className="intro-face">{first}</span>
        </p>
        <p className="intro-name intro-last">
          <span className="intro-depth">{last}</span>
          <span className="intro-face">{last}</span>
        </p>
        <p className="intro-tag mono">{profile.headline}</p>
        <div className="intro-embers">
          {EMBERS.map((e, i) => <i key={i} style={{ left: `${e.left}%`, animationDelay: `${e.delay}s`, width: e.size, height: e.size } as CSSProperties} />)}
        </div>
      </div>
      <i className="intro-flash" />
      <span className="intro-skip mono">Skip ▸ any key</span>
    </div>
  )
}
