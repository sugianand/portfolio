import { useEffect, useRef } from 'react'
import { profile } from '../data'
import { loadNameFont, nameLayout, paintName } from '../lib/heroName'
import { markIntroSeen } from '../lib/intro'
import { accentHex, emit, getState, hexToRgb } from '../lib/store'
import { createTitleLight, FOCAL, type Shot, type Vec3 } from '../lib/titleLight'

// The opening, cut like a product film: two macro shots of light moving through the
// letters, a pull-back to the whole name, then the name lands on the hero. Seconds.
const CUT_1 = 1.15 // first macro ends
const CUT_2 = 2.05 // second macro ends, the pull-back starts
const HOLD_END = 4.1 // the name is let go
const LAND = 0.8 // the glide onto the hero name
const HANDOFF = 0.25 // solid letters dissolve into the hero's dots
const FONT_WAIT = 1200 // ms before giving up on the web font

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const smooth = (a: number, b: number, x: number) => {
  const k = clamp01((x - a) / (b - a))
  return k * k * (3 - 2 * k)
}
const lerp = (a: number, b: number, k: number) => a + (b - a) * k
const lerp3 = (a: Vec3, b: Vec3, k: number): Vec3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)]
const blend = (a: Shot, b: Shot, k: number): Shot => ({
  eye: lerp3(a.eye, b.eye, k),
  at: lerp3(a.at, b.at, k),
  lamp: lerp3(a.lamp, b.lamp, k),
  haze: lerp(a.haze, b.haze, k),
  blur: lerp(a.blur, b.blur, k),
  depth: lerp(a.depth, b.depth, k),
})

/** Square-on to the name, placed so its block covers exactly this box on screen. */
function facing(box: { left: number; top: number; width: number; height: number }, stage: HTMLElement) {
  const [w, h] = [stage.clientWidth, stage.clientHeight]
  const x = (w / 2 - (box.left + box.width / 2)) / box.width
  const y = (box.top + box.height / 2 - h / 2) / box.width
  return { eye: [x, y, (FOCAL * h) / box.width] as Vec3, at: [x, y, 0] as Vec3 }
}

function shotAt(t: number, title: ReturnType<typeof facing>): Shot {
  if (t < CUT_1) {
    const k = t / CUT_1
    return {
      eye: [lerp(-0.4, -0.35, k), -0.07, 0.23],
      at: [lerp(-0.31, -0.25, k), 0.04, 0],
      lamp: [lerp(-0.62, -0.2, k), 0.07, -0.16],
      haze: 3 * smooth(0, 0.6, t),
      blur: 1,
      depth: 0.022,
    }
  }
  if (t < CUT_2) {
    const k = (t - CUT_1) / (CUT_2 - CUT_1)
    return {
      eye: [lerp(0.36, 0.3, k), 0.12, 0.22],
      at: [lerp(0.24, 0.17, k), 0.02, 0],
      lamp: [lerp(0.42, 0.08, k), -0.02, -0.15],
      haze: 2.6,
      blur: 1,
      depth: 0.022,
    }
  }
  // Fast out of the cut, then a drift that never quite stops.
  const s = t - CUT_2
  const k = 1 - Math.exp(-s * 3.4)
  const from: Shot = { eye: [0.12, -0.06, 0.3], at: [0.03, 0, 0], lamp: [-0.1, 0.02, -0.2], haze: 4, blur: 0.6, depth: 0.02 }
  const drift = 1.07 - 0.02 * s
  const to: Shot = {
    eye: [title.eye[0], title.eye[1], title.eye[2] * drift],
    at: title.at,
    lamp: [lerp(-0.3, 0.26, smooth(0, 2.4, s)), 0.035, -0.2],
    haze: 6,
    blur: 0,
    depth: 0.008,
  }
  return blend(from, to, k)
}

/** The opening title sequence. It plays once a visit and any key, click, scroll or touch skips it. */
export function TitleCard({ onDone }: { onDone: () => void }) {
  const rootRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const tagRef = useRef<HTMLParagraphElement>(null)
  const skipRef = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const root = rootRef.current!
    const canvas = canvasRef.current!
    const tag = tagRef.current!
    const skipLabel = skipRef.current!
    const page = document.documentElement
    markIntroSeen()
    page.classList.add('intro-lock')

    const light = createTitleLight(canvas, new URLSearchParams(window.location.search).has('intro'))
    let frame = 0
    let start = 0 // when the light comes up; 0 while the lettering loads
    let leaving = 0 // when the landing started
    let landed = false
    let disposed = false
    let last: Shot | null = null

    const finish = () => {
      if (!landed) emit('intro-done')
      landed = true
      page.classList.remove('intro-lock')
      onDone()
    }

    const heroBox = () => document.querySelector('.particle-name')!.getBoundingClientRect()
    const titleBox = () => {
      const { width, left } = heroBox()
      const { height } = nameLayout(width)
      return { left, width, height, top: (window.innerHeight - height) / 2 - window.innerHeight * 0.03 }
    }

    const build = () => {
      const { width } = heroBox()
      const { height } = nameLayout(width)
      const scale = Math.min(4096, Math.max(2048, width * 3)) / width
      const art = document.createElement('canvas')
      art.width = Math.round(width * scale)
      art.height = Math.round(height * scale)
      const ctx = art.getContext('2d')!
      ctx.fillStyle = '#000'
      ctx.fillRect(0, 0, art.width, art.height)
      ctx.scale(scale, scale)
      paintName(ctx, width, '#f00', '#ff0')
      light?.setName(art)
      light?.resize()
    }

    const cssColor = (name: string) => hexToRgb(getComputedStyle(page).getPropertyValue(name).trim()) as Vec3
    const ink = cssColor('--cream')
    const { accent, theme } = getState()
    const stop = hexToRgb(accentHex(accent, theme)) as Vec3

    const leave = () => {
      if (leaving) return
      leaving = performance.now()
      if (!last) finish()
    }

    let frames = 0
    let before = 0
    let spent = 0
    const draw = (now: number) => {
      if (disposed || !light) return
      // A slow GPU gets a softer picture rather than a stuttering one.
      if (before && frames < 12) {
        spent += now - before
        if (++frames === 12 && spent / 12 > 34) light.ease()
      }
      before = now
      const t = Math.max(0, now - start) / 1000
      if (!leaving && t >= HOLD_END) leave()
      const box = titleBox()
      const out = leaving ? Math.max(0, now - leaving) / 1000 : 0
      const shot = leaving && last ? last : shotAt(t, facing(box, canvas))
      if (!leaving) last = shot
      let view = shot
      if (leaving) {
        const k = smooth(0, LAND, out)
        const home = facing(heroBox(), canvas)
        view = blend(shot, { ...home, lamp: [0, 0, -0.4], haze: 0, blur: 0, depth: 0 }, 1 - (1 - k) ** 2)
      }
      const settle = smooth(LAND * 0.3, LAND * 0.95, out)
      if (out >= LAND && !landed) {
        landed = true
        emit('intro-done')
      }
      light.draw({ ...view, settle, fade: 1 - smooth(LAND, LAND + HANDOFF, out) }, now / 1000, ink, stop)
      root.classList.add('is-live')
      const words = smooth(CUT_2 + 0.75, CUT_2 + 1.4, t) * (1 - smooth(0, 0.25, out))
      tag.style.opacity = String(words)
      tag.style.transform = `translateY(${box.top + box.height + Math.max(20, window.innerHeight * 0.045)}px)`
      skipLabel.style.opacity = String(smooth(0.5, 1, t) * (1 - smooth(0, 0.2, out)))
      if (out >= LAND + HANDOFF) finish()
      else frame = requestAnimationFrame(draw)
    }

    const timers: number[] = []
    if (!light) timers.push(window.setTimeout(finish))
    else {
      const wait = new Promise((resolve) => timers.push(window.setTimeout(resolve, FONT_WAIT)))
      Promise.race([loadNameFont().catch(() => undefined), wait]).then(() => {
        if (disposed || leaving) return
        build()
        start = performance.now()
        frame = requestAnimationFrame(draw)
      })
    }

    // Skipping goes straight to the landing. The skipping key is swallowed so it doesn't
    // also fire a site shortcut; once the landing starts, keys work as usual.
    const onKey = (e: KeyboardEvent) => {
      if (leaving) return
      e.preventDefault()
      e.stopImmediatePropagation()
      leave()
    }
    const pointerEvents = ['pointerdown', 'wheel', 'touchstart'] as const
    window.addEventListener('keydown', onKey, { capture: true })
    pointerEvents.forEach((e) => window.addEventListener(e, leave, { passive: true }))
    window.addEventListener('resize', build)
    return () => {
      disposed = true
      cancelAnimationFrame(frame)
      timers.forEach(clearTimeout)
      window.removeEventListener('keydown', onKey, { capture: true })
      pointerEvents.forEach((e) => window.removeEventListener(e, leave))
      window.removeEventListener('resize', build)
      page.classList.remove('intro-lock')
    }
  }, [onDone])

  return (
    <div className="intro" ref={rootRef} aria-hidden="true">
      <canvas ref={canvasRef} />
      <p className="intro-tag" ref={tagRef}>{profile.headline}</p>
      <span className="intro-skip" ref={skipRef}>Skip</span>
    </div>
  )
}
