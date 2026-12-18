import { useEffect, useRef } from 'react'
import { STOPS } from '../lib/trips'
import { landDots } from '../lib/worldDots'


const RAD = Math.PI / 180
const SPIN = 12 // degrees a second
const HOME = -86 // the longitude that faces you when motion is reduced: the stops
const TILT = 24 // the latitude at the centre of the view, so the northern hemisphere leans in

type Vec = [number, number, number]
const toVec = (lng: number, lat: number): Vec => [Math.cos(lat * RAD) * Math.cos(lng * RAD), Math.cos(lat * RAD) * Math.sin(lng * RAD), Math.sin(lat * RAD)]

/** Points along the great circle from a to b, for the dashed legs between stops. */
function leg(a: readonly number[], b: readonly number[], steps = 24): [number, number][] {
  const [p, q] = [toVec(a[0], a[1]), toVec(b[0], b[1])]
  const angle = Math.acos(Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2]))
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps
    const [s1, s2] = [Math.sin((1 - t) * angle) / Math.sin(angle), Math.sin(t * angle) / Math.sin(angle)]
    const v = [0, 1, 2].map((k) => s1 * p[k] + s2 * q[k])
    return [Math.atan2(v[1], v[0]) / RAD, Math.asin(v[2] / Math.hypot(...v)) / RAD]
  })
}
/** A #rrggbb color at an opacity, since canvas can't be relied on to parse color-mix(). */
const alpha = (hex: string, a: number) => {
  const n = parseInt(hex.replace('#', ''), 16)
  return Number.isNaN(n) ? `rgba(122, 167, 255, ${a})` : `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`
}

// Each 4° land cell becomes four dots 2° apart, so coastlines read as shapes rather than a grid.
const DOTS = landDots.flatMap(([lng, lat]) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => [lng + a, lat + b] as const))

const LEGS = STOPS.map((stop, i) => leg(stop.at, STOPS[(i + 1) % STOPS.length].at))

/** A dotted globe that turns on its own and pins the places from the reel. */
export function Globe() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let spin = still ? HOME : HOME - 70
    const tilt = TILT
    let frame = 0
    let last = 0
    let visible = false
    let colors = { hue: '#7aa7ff', text: '#c9c3b8' }

    const readColors = () => {
      const css = getComputedStyle(canvas)
      colors = { hue: css.getPropertyValue('--hue').trim() || colors.hue, text: css.getPropertyValue('--soft').trim() || colors.text }
    }

    const size = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      canvas.width = canvas.clientWidth * dpr
      canvas.height = canvas.clientHeight * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    const draw = (time: number) => {
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      const r = Math.min(w, h) / 2 - 18
      const [cx, cy] = [w / 2, h / 2]
      const [sinT, cosT] = [Math.sin(tilt * RAD), Math.cos(tilt * RAD)]
      // Orthographic projection: x, y on screen, z toward you (z > 0 is the near side).
      const project = (lng: number, lat: number) => {
        const d = (lng - spin) * RAD
        const [cl, sl] = [Math.cos(lat * RAD), Math.sin(lat * RAD)]
        return { x: cx + r * cl * Math.sin(d), y: cy - r * (cosT * sl - sinT * cl * Math.cos(d)), z: sinT * sl + cosT * cl * Math.cos(d) }
      }
      ctx.clearRect(0, 0, w, h)

      // The sphere: a soft lit face, a glow, and a rim.
      const face = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r)
      face.addColorStop(0, alpha(colors.hue, 0.22))
      face.addColorStop(1, alpha(colors.hue, 0.04))
      ctx.fillStyle = face
      ctx.shadowColor = colors.hue
      ctx.shadowBlur = 40
      ctx.beginPath()
      ctx.arc(cx, cy, r, 0, Math.PI * 2)
      ctx.fill()
      ctx.shadowBlur = 0
      ctx.strokeStyle = alpha(colors.hue, 0.45)
      ctx.lineWidth = 1
      ctx.stroke()

      // Graticule every 30°, near side only.
      ctx.strokeStyle = alpha(colors.hue, 0.16)
      const line = (pts: { x: number; y: number; z: number }[]) => {
        ctx.beginPath()
        let pen = false
        for (const p of pts) {
          if (p.z > 0) { if (pen) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); pen = true } else pen = false
        }
        ctx.stroke()
      }
      for (let lng = -180; lng < 180; lng += 30) line(Array.from({ length: 31 }, (_, i) => project(lng, -90 + i * 6)))
      for (let lat = -60; lat <= 60; lat += 30) line(Array.from({ length: 61 }, (_, i) => project(-180 + i * 6, lat)))

      // Land: the far side as faint specks for depth, the near side brighter toward the middle.
      ctx.fillStyle = colors.hue
      for (const [lng, lat] of DOTS) {
        const p = project(lng, lat)
        ctx.globalAlpha = p.z > 0 ? 0.3 + 0.7 * p.z : 0.07
        const s = p.z > 0 ? 0.9 + 1.1 * p.z : 0.7
        ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s)
      }
      ctx.globalAlpha = 1

      // The legs between stops, dashed and marching.
      ctx.strokeStyle = colors.text
      ctx.lineWidth = 1.6
      ctx.setLineDash([3, 5])
      ctx.lineDashOffset = still ? 0 : -time / 60
      for (const l of LEGS) line(l.map(([lng, lat]) => project(lng, lat)))
      ctx.setLineDash([])

      // Pins: a pulsing ring and a label, while they face you.
      ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace'
      ctx.textBaseline = 'middle'
      STOPS.forEach((stop, i) => {
        const p = project(stop.at[0], stop.at[1])
        if (p.z <= 0.05) return
        ctx.globalAlpha = Math.min(1, p.z * 2)
        const pulse = still ? 0 : ((time / 1400 + i / 3) % 1)
        ctx.strokeStyle = colors.hue
        ctx.lineWidth = 1.5
        ctx.globalAlpha *= 1 - pulse
        ctx.beginPath()
        ctx.arc(p.x, p.y, 4 + pulse * 12, 0, Math.PI * 2)
        ctx.stroke()
        ctx.globalAlpha = Math.min(1, p.z * 2)
        ctx.fillStyle = '#f4f0e9'
        ctx.beginPath()
        ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = colors.text
        // Place nearby labels on different sides where possible.
        const left = stop.name === 'Chicago' || stop.name === 'Bengaluru'
        ctx.textAlign = left ? 'right' : 'left'
        ctx.fillText(stop.name.toUpperCase(), p.x + (left ? -9 : 9), p.y + (stop.name === 'Tennessee' ? 6 : -4))
      })
      ctx.globalAlpha = 1
    }

    const tick = (time: number) => {
      const dt = last ? Math.min(0.05, (time - last) / 1000) : 0
      last = time
      spin += dt * SPIN
      draw(time)
      frame = visible ? requestAnimationFrame(tick) : 0
    }
    const start = () => {
      if (still) { draw(0); return }
      if (!frame && visible) { last = 0; frame = requestAnimationFrame(tick) }
    }

    readColors()
    size()
    draw(0)
    const resize = new ResizeObserver(() => { size(); draw(performance.now()) })
    resize.observe(canvas)
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && !document.hidden
      if (visible) { readColors(); start() }
    })
    seen.observe(canvas)
    const onVisibility = () => { visible = !document.hidden; if (visible) start() }
    document.addEventListener('visibilitychange', onVisibility)
    // The theme toggle changes --hue; pick it up on the next frame.
    const theme = new MutationObserver(() => { readColors(); draw(performance.now()) })
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })

    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect()
      seen.disconnect()
      theme.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  return <canvas ref={ref} className="hobby-globe" aria-hidden="true" />
}
