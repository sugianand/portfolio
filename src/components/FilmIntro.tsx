import { useEffect, useRef, useState } from 'react'
import { filmBox, pairDots, TITLE_AT, type Box, type Dot } from '../lib/film'
import { loadNameFont, sampleName } from '../lib/heroName'
import { markIntroSeen } from '../lib/intro'
import { accentHex, emit, getState, hexToRgb } from '../lib/store'

const DIR = `${import.meta.env.BASE_URL}film/`
const START_WAIT = 4000 // ms for the film to start before the drawn title takes over
const IDLE_WAIT = 9000 // ms on the opening frame before the film starts without sound
const STALL_WAIT = 5000 // ms of buffering before moving on to the site
// The change from SUGI to the hero name, in seconds.
const BREAK = 0.45 // the solid title turns into dots, in place
const FLY = 1.35 // each dot's flight
const SWEEP = 0.5 // how much later the last dot leaves than the first
const END = BREAK + SWEEP + FLY

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const smooth = (a: number, b: number, x: number) => {
  const k = clamp01((x - a) / (b - a))
  return k * k * (3 - 2 * k)
}
const lerp = (a: number, b: number, k: number) => a + (b - a) * k

type RGB = [number, number, number]
type Gold = Dot & { shade: number }
type Flight = { from: Gold; x: number; y: number; accent: boolean; delay: number; swirl: number; px: number; py: number }

const SHADES = 24
// Dark to bright through the film's own gold, for drawing thousands of dots with few colors.
const gold = (k: number): RGB => [lerp(58, 255, k), lerp(30, 190, k), lerp(8, 96, k ** 1.4)]

const pickSource = () => {
  if (Math.min(window.innerWidth, window.innerHeight) < 600) return `${DIR}sugi-720.mp4`
  const av1 = document.createElement('video').canPlayType('video/webm; codecs="av01.0.08M.10, opus"')
  return `${DIR}sugi-1080.${av1 === 'probably' ? 'webm' : 'mp4'}`
}

const loadTitle = async () => {
  const image = new Image()
  image.src = `${DIR}title.webp`
  await image.decode()
  return image
}

/** The gold title as a grid of about `count` lit dots, in 0..1 film coordinates. */
function readTitle(image: HTMLImageElement, count: number) {
  const canvas = document.createElement('canvas')
  const [w, h] = [(canvas.width = image.naturalWidth), (canvas.height = image.naturalHeight)]
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(image, 0, 0)
  const data = ctx.getImageData(0, 0, w, h).data
  // The block of letters, without the light streaks that run past it.
  const [x0, x1, y0, y1] = [0.129 * w, 0.87 * w, 0.325 * h, 0.67 * h]
  const step = Math.sqrt(((x1 - x0) * (y1 - y0) * 0.86) / count)
  const dots: Gold[] = []
  for (let y = y0 + step / 2; y < y1; y += step) {
    for (let x = x0 + step / 2; x < x1; x += step) {
      const i = (Math.floor(y) * w + Math.floor(x)) * 4
      const lit = Math.max(data[i], data[i + 1], data[i + 2]) / 255
      if (lit > 0.11) dots.push({ x: x / w, y: y / h, shade: Math.round(clamp01((lit - 0.11) / 0.8) * (SHADES - 1)) })
    }
  }
  return { dots, cell: step / w }
}

/**
 * The opening film. It ends on SUGI in gold, which breaks into dots that become the name in
 * the hero. A key, a scroll, a swipe or the button skips to that ending.
 *
 * It always plays with sound. Browsers that insist on a click first get the opening frame and
 * an invitation to click, so picture and music start together.
 */
export function FilmIntro({ onDone, onFail }: { onDone: () => void; onFail: () => void }) {
  const rootRef = useRef<HTMLDivElement>(null)
  const shadeRef = useRef<HTMLDivElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const leaveRef = useRef<() => void>(undefined)
  const beginRef = useRef<() => void>(undefined)
  const [waiting, setWaiting] = useState(false)

  useEffect(() => {
    const root = rootRef.current!
    const video = videoRef.current!
    const canvas = canvasRef.current!
    const shade = shadeRef.current!
    const bar = barRef.current!
    const ctx = canvas.getContext('2d')!
    const page = document.documentElement
    page.classList.add('intro-lock')

    let disposed = false
    let started = false
    let leaving = 0
    let asked = 0
    let volume = 1
    let skipped = false
    let raf = 0
    let stall = 0
    let box: Box = filmBox(window.innerWidth, window.innerHeight)
    let flights: Flight[] = []
    let size = 2
    let cell = 0.004
    let nameWidth = 0
    const title = loadTitle()
    title.catch(() => undefined)

    const hero = () => document.querySelector<HTMLElement>('.particle-name')!
    const cssRgb = (name: string) => hexToRgb(getComputedStyle(page).getPropertyValue(name).trim()).map((v) => v * 255) as RGB
    const { accent, theme } = getState()
    const inks: [RGB, RGB] = [cssRgb('--cream'), hexToRgb(accentHex(accent, theme)).map((v) => v * 255) as RGB]

    const layout = () => {
      box = filmBox(root.clientWidth, root.clientHeight)
      Object.assign(video.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` })
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.floor(root.clientWidth * dpr)
      canvas.height = Math.floor(root.clientHeight * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    const plan = async () => {
      const [image] = await Promise.all([title, loadNameFont().catch(() => undefined)])
      if (disposed) return
      nameWidth = hero().clientWidth
      const name = sampleName(nameWidth)
      // Slightly fewer than the name has, so every dot of the title is used and none leaves a hole.
      const read = readTitle(image, name.dots.length * 0.92)
      const pairs = pairDots(read.dots, name.dots)
      size = name.size
      cell = read.cell
      flights = name.dots.map((dot, i) => {
        const from = read.dots[pairs[i]]
        return { ...dot, from, delay: ((from.x - 0.13) / 0.74) * SWEEP * 0.7 + Math.random() * SWEEP * 0.3, swirl: 0.55 + Math.random() * 0.9, px: NaN, py: NaN }
      })
    }

    const finish = () => {
      emit('film-done')
      page.classList.remove('intro-lock')
      onDone()
    }

    const leave = () => {
      if (leaving) return
      markIntroSeen()
      leaving = asked = performance.now()
      volume = video.volume
      skipped = video.currentTime < TITLE_AT - 0.5
      window.clearTimeout(idle)
      setWaiting(false)
      bar.style.display = 'none'
    }
    leaveRef.current = leave

    // Dots of one color are drawn together, which keeps thousands of them cheap.
    const drawDots = (t: number) => {
      const home = hero().getBoundingClientRect()
      const [cx, cy] = [box.left + box.width / 2, box.top + box.height / 2]
      const reach = Math.min(box.width, window.innerWidth) * 0.11
      const appear = smooth(0, BREAK * 0.55, t)
      const tone = smooth(BREAK + FLY * 0.35, END - 0.1, t)
      const buckets: Flight[][] = Array.from({ length: SHADES * 2 }, () => [])
      for (const f of flights) buckets[f.from.shade + (f.accent ? SHADES : 0)].push(f)
      ctx.clearRect(0, 0, root.clientWidth, root.clientHeight)
      ctx.globalAlpha = appear
      ctx.lineCap = 'butt'
      buckets.forEach((bucket, b) => {
        if (!bucket.length) return
        const start = gold((b % SHADES) / (SHADES - 1))
        const ink = inks[b < SHADES ? 0 : 1]
        const color = `rgb(${start.map((v, i) => Math.round(lerp(v, ink[i], tone))).join(' ')})`
        ctx.fillStyle = ctx.strokeStyle = color
        for (const f of bucket) {
          const k = clamp01((t - BREAK - f.delay) / FLY)
          const e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2
          // Solid at first, then the title opens into the dots the film is made of.
          const block = box.width * cell * lerp(1.08, 0.74, smooth(BREAK * 0.4, BREAK, t))
          const side = lerp(block, size, e)
          const sx = box.left + f.from.x * box.width - block / 2
          const sy = box.top + f.from.y * box.height - block / 2
          const [dx, dy] = [sx - cx, sy - cy]
          const far = Math.hypot(dx, dy) || 1
          const burst = Math.sin(Math.PI * Math.min(1, k * 1.15)) * (1 - e) * reach * f.swirl * 2
          const x = lerp(sx, home.left + f.x, e) + (dx / far) * burst
          const y = lerp(sy, home.top + f.y, e) + (dy / far) * burst
          const [mx, my] = [x - f.px, y - f.py]
          const speed = Math.hypot(mx, my)
          if (speed > side * 1.2 && speed < 200) {
            ctx.lineWidth = side
            ctx.beginPath()
            ctx.moveTo(x + side / 2 - mx * 1.4, y + side / 2 - my * 1.4)
            ctx.lineTo(x + side / 2, y + side / 2)
            ctx.stroke()
          } else ctx.fillRect(x, y, side, side)
          f.px = x
          f.py = y
        }
      })
      ctx.globalAlpha = 1
    }

    const tick = (now: number) => {
      if (disposed) return
      raf = requestAnimationFrame(tick)
      if (!leaving) {
        if (video.currentTime >= TITLE_AT) leave()
        else return
      }
      // The dots are normally ready long before this; if not, wait for them, but not forever.
      if (!flights.length && now - asked < 1500) leaving = now
      const t = (now - leaving) / 1000
      if (t < 0) return
      drawDots(t)
      video.style.opacity = String(1 - smooth(BREAK * 0.25, BREAK, t))
      // Left early, the music fades; at the film's real end it rings out by itself.
      if (skipped) video.volume = volume * (1 - smooth(0.1, 1.1, t))
      shade.style.opacity = String(1 - smooth(BREAK + FLY * 0.3, END - 0.15, t))
      root.style.background = 'none'
      if (t >= END) {
        cancelAnimationFrame(raf)
        finish()
      }
    }

    const markStarted = () => {
      started = true
      window.clearTimeout(startTimer)
    }
    const fail = () => {
      if (!disposed && !started && !leaving) onFail()
    }
    const startTimer = window.setTimeout(fail, START_WAIT)
    const onWaiting = () => {
      window.clearTimeout(stall)
      stall = window.setTimeout(leave, STALL_WAIT)
    }
    const onPlaying = () => {
      markStarted()
      window.clearTimeout(stall)
    }

    layout()
    plan().catch(() => undefined)
    raf = requestAnimationFrame(tick)
    video.src = pickSource()
    let idle = 0
    const playMuted = () => {
      video.muted = true
      setWaiting(false)
      video.play().catch(fail)
    }
    // Any click starts a waiting film, and brings the sound to one that had to start silently.
    const begin = () => {
      if (leaving) return
      window.clearTimeout(idle)
      setWaiting(false)
      video.muted = false
      video.play().catch(playMuted)
    }
    beginRef.current = begin
    video.play().catch((error: DOMException) => {
      if (disposed || error.name === 'AbortError') return
      if (error.name !== 'NotAllowedError') return fail()
      window.clearTimeout(startTimer)
      setWaiting(true)
      idle = window.setTimeout(playMuted, IDLE_WAIT)
    })

    const onKey = (e: KeyboardEvent) => {
      if (leaving || e.metaKey || e.ctrlKey || e.altKey || ['Tab', 'Shift'].includes(e.key)) return
      if (root.contains(e.target as Node) && (e.key === 'Enter' || e.key === ' ')) return
      e.preventDefault()
      e.stopImmediatePropagation()
      if (video.paused && !started && e.key !== 'Escape') begin()
      else leave()
    }
    const onHide = () => {
      if (document.hidden) video.pause()
      else if (!leaving && started) video.play().catch(() => undefined)
    }
    const onResize = () => {
      layout()
      if (hero().clientWidth !== nameWidth) plan().catch(() => undefined)
    }
    video.addEventListener('playing', onPlaying)
    video.addEventListener('waiting', onWaiting)
    video.addEventListener('error', fail)
    video.addEventListener('ended', leave)
    window.addEventListener('keydown', onKey, { capture: true })
    window.addEventListener('wheel', leave, { passive: true })
    window.addEventListener('touchmove', leave, { passive: true })
    window.addEventListener('resize', onResize)
    document.addEventListener('visibilitychange', onHide)
    return () => {
      disposed = true
      cancelAnimationFrame(raf)
      window.clearTimeout(startTimer)
      window.clearTimeout(stall)
      window.clearTimeout(idle)
      video.removeEventListener('playing', onPlaying)
      video.removeEventListener('waiting', onWaiting)
      video.removeEventListener('error', fail)
      video.removeEventListener('ended', leave)
      video.pause()
      window.removeEventListener('keydown', onKey, { capture: true })
      window.removeEventListener('wheel', leave)
      window.removeEventListener('touchmove', leave)
      window.removeEventListener('resize', onResize)
      document.removeEventListener('visibilitychange', onHide)
      page.classList.remove('intro-lock')
    }
  }, [onDone, onFail])

  return (
    <div className="intro film" ref={rootRef} role="region" aria-label="Opening film" onClick={() => beginRef.current?.()}>
      <div className="film-shade" ref={shadeRef} />
      <video ref={videoRef} playsInline preload="auto" poster={`${DIR}first.webp`} aria-hidden="true" tabIndex={-1} />
      <canvas ref={canvasRef} aria-hidden="true" />
      {waiting && <button type="button" className="film-begin">{window.matchMedia('(pointer: coarse)').matches ? 'Tap' : 'Click'} to begin</button>}
      <div className="film-bar" ref={barRef} onClick={(e) => e.stopPropagation()}>
        <button type="button" onClick={() => leaveRef.current?.()}>Skip intro</button>
      </div>
    </div>
  )
}
