import { useEffect, useRef, type ReactNode } from 'react'

// Small looping scenes for the Off-Screen tiles, drawn in SVG and animated with SMIL so each
// scene's parts share one clock. They pause off-screen, and hold a single frame when the
// visitor prefers reduced motion.

const CREAM = '#f4f0e9'

function Scene({ children, hold, className = '' }: { children: ReactNode; hold: number; className?: string }) {
  const ref = useRef<SVGSVGElement>(null)
  useEffect(() => {
    const svg = ref.current
    if (!svg) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      svg.pauseAnimations()
      svg.setCurrentTime(hold)
      return
    }
    svg.pauseAnimations()
    const seen = new IntersectionObserver(([entry]) => (entry.isIntersecting ? svg.unpauseAnimations() : svg.pauseAnimations()))
    seen.observe(svg)
    return () => seen.disconnect()
  }, [hold])
  return (
    <svg ref={ref} className={`scene ${className}`} viewBox="0 0 320 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="320" height="160" fill="#0e0d0c" />
      {children}
    </svg>
  )
}

const loop = { repeatCount: 'indefinite' } as const

/** The camera pulls back from the screen to the audience, where one viewer works through a bucket of popcorn. */
export function CinemaScene() {
  const bite = { dur: '2.6s', keyTimes: '0;.25;.42;.58;.75;1', ...loop }
  const seats = (y: number, w: number, h: number, step: number, from: number) =>
    Array.from({ length: Math.ceil((320 - from) / step) }, (_, i) => <rect key={i} x={from + i * step} y={y} width={w} height={h} rx={w / 4} />)
  return (
    <Scene hold={5}>
      <defs>
        <linearGradient id="cine-screen" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#6d4bd6" />
          <stop offset="1" stopColor="#2a7fd4" />
        </linearGradient>
        <radialGradient id="cine-spill" cx=".5" cy="0" r="1">
          <stop offset="0" stopColor="#c18cff" stopOpacity=".28" />
          <stop offset="1" stopColor="#c18cff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g transform="translate(160 50)">
        <g>
          <animateTransform attributeName="transform" type="scale" values="2.4;2.4;1;1;2.4" keyTimes="0;.12;.45;.88;1" calcMode="spline" keySplines=".5 0 .2 1;.5 0 .2 1;.5 0 .2 1;.5 0 .2 1" dur="11s" {...loop} />
          <g transform="translate(-160 -50)">
            {/* Wall lights */}
            {[30, 58, 86].map((y) => <g key={y} fill="#c18cff" opacity=".5"><circle cx="18" cy={y} r="1.6" /><circle cx="302" cy={y} r="1.6" /></g>)}
            {/* Curtains and the screen, with something playing on it */}
            <rect x="54" y="8" width="12" height="86" fill="#3a1f45" />
            <rect x="254" y="8" width="12" height="86" fill="#3a1f45" />
            <rect x="66" y="12" width="188" height="78" rx="2" fill="url(#cine-screen)">
              <animate attributeName="opacity" values=".82;1;.88;1;.82" dur="1.8s" {...loop} />
            </rect>
            <circle cy="40" r="13" fill="#ffd28a" opacity=".9">
              <animate attributeName="cx" values="100;220" dur="11s" {...loop} />
            </circle>
            {[[90, 24], [140, 20], [196, 30], [232, 22]].map(([x, y]) => <circle key={x} cx={x} cy={y} r=".9" fill={CREAM} opacity=".8" />)}
            <path d="M66 90 L96 66 L120 80 L148 58 L178 82 L206 64 L254 90 Z" fill="#120f1c" opacity=".75" />
            <rect x="40" y="90" width="240" height="70" fill="url(#cine-spill)" />
            {/* Far row, with a few heads */}
            <g fill="#1b1820">{seats(106, 22, 16, 27, 22)}</g>
            {[64, 118, 253].map((x) => <circle key={x} cx={x} cy="103" r="6.5" fill="#15121a" stroke="#c18cff" strokeOpacity=".35" />)}
            {/* The viewer, the popcorn, and the hand going back for more */}
            <path d="M172 146 Q174 124 196 124 Q218 124 220 146 Z" fill="#1a1720" stroke="#c18cff" strokeOpacity=".45" />
            <circle cx="196" cy="112" r="11.5" fill="#1a1720" stroke="#c18cff" strokeOpacity=".55" />
            <path d="M219 119 L235 119 L232 141 L222 141 Z" fill={CREAM} />
            <path d="M219 119 L224.3 119 L225.2 141 L222 141 Z M229.7 119 L235 119 L232 141 L228.8 141 Z" fill="#e5483b" />
            {[[221, 117, 3], [225, 115, 3.4], [229, 116.5, 3], [233, 117.5, 2.6], [227, 112.5, 2.6]].map(([x, y, r]) => <circle key={x + y} cx={x} cy={y} r={r} fill="#f6e3a6" />)}
            <line x1="212" y1="130" x2="226" y2="116" stroke="#2c2735" strokeWidth="5" strokeLinecap="round">
              <animate attributeName="x2" values="226;226;206;206;226;226" {...bite} />
              <animate attributeName="y2" values="116;116;108;108;116;116" {...bite} />
            </line>
            <circle r="2.4" fill="#f6e3a6">
              <animate attributeName="cx" values="226;226;206;206;226;226" {...bite} />
              <animate attributeName="cy" values="113;113;105;105;113;113" {...bite} />
              <animate attributeName="opacity" values="1;1;1;0;0;1" {...bite} />
            </circle>
            {/* Near row, in front of the viewer */}
            <g fill="#141217">{seats(140, 36, 24, 44, 6)}</g>
          </g>
        </g>
      </g>
    </Scene>
  )
}

/** A bowl built one layer at a time, with steam rising off it. */
export function BowlScene() {
  const dur = '7s'
  // Each layer drops in at its own moment, stays, and clears before the next bowl.
  const layer = (at: number) => ({
    keyTimes: `0;${at};${(at + 0.06).toFixed(2)};.9;.96;1`,
    dur,
    ...loop,
  })
  const drop = (at: number, children: ReactNode) => (
    <g opacity="0">
      <animateTransform attributeName="transform" type="translate" values="0 -110;0 -110;0 0;0 0;0 0;0 -110" calcMode="spline" keySplines="0 0 1 1;.5 0 .6 1.3;0 0 1 1;0 0 1 1;0 0 1 1" {...layer(at)} />
      <animate attributeName="opacity" values="0;0;1;1;0;0" {...layer(at)} />
      {children}
    </g>
  )
  return (
    <Scene hold={6}>
      <rect y="146" width="320" height="14" fill="#f5d547" opacity=".08" />
      {[132, 160, 188].map((x, i) => (
        <path key={x} d={`M${x} 80 q -6 -10 0 -20 q 6 -10 0 -20`} fill="none" stroke={CREAM} strokeOpacity=".4" strokeWidth="2" strokeLinecap="round" opacity="0">
          <animate attributeName="opacity" values="0;.7;0" dur="3s" begin={`${i}s`} {...loop} />
          <animateTransform attributeName="transform" type="translate" values="0 6;0 -12" dur="3s" begin={`${i}s`} {...loop} />
        </path>
      ))}
      <path d="M98 98 Q 102 148 160 148 Q 218 148 222 98 Z" fill="#1f1b12" stroke="#f5d547" strokeOpacity=".7" strokeWidth="2" />
      <ellipse cx="160" cy="98" rx="62" ry="10" fill="#2a2418" stroke="#f5d547" strokeOpacity=".7" strokeWidth="2" />
      {drop(0.04, [[112, 97], [118, 94], [124, 99], [130, 95], [136, 98], [142, 94], [148, 99], [126, 92], [116, 100], [140, 101]].map(([x, y]) => <ellipse key={`${x}${y}`} cx={x} cy={y} rx="2.4" ry="1.2" fill={CREAM} />))}
      {drop(0.16, [[152, 95], [158, 99], [164, 94], [170, 98], [156, 92], [168, 101]].map(([x, y]) => <ellipse key={`${x}${y}`} cx={x} cy={y} rx="2.8" ry="1.7" fill="#6b4330" />))}
      {drop(0.28, [[176, 94], [186, 98], [196, 93], [204, 98], [182, 101]].map(([x, y]) => <rect key={`${x}${y}`} x={x} y={y - 2.5} width="8" height="5" rx="1.5" fill="#c98d4b" />))}
      {drop(0.4, [[122, 96], [146, 97], [166, 92], [192, 100], [134, 92], [178, 96]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="2" fill="#e5483b" />))}
      {drop(0.52, <path d="M186 92 q 6 -5 13 -1 q 6 4 0 8 q -7 4 -13 0 q -4 -4 0 -7 Z" fill="#7bb661" />)}
      {drop(0.64, [[128, 94], [150, 99], [172, 95], [196, 96], [140, 98], [162, 92]].map(([x, y]) => <line key={`${x}${y}`} x1={x} y1={y} x2={x + 5} y2={y - 2} stroke="#f5d547" strokeWidth="1.4" strokeLinecap="round" />))}
    </Scene>
  )
}
