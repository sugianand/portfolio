import { useEffect, useRef, useState, type ReactNode } from 'react'

// The Sports tile's highlight reel: six plays, each from its own camera, cycling while the
// tile is on screen. Players are stick figures posed by keyframes; every clip is its own
// SVG, so remounting it restarts its SMIL clock from zero.

const CREAM = '#f4f0e9'
const ORANGE = '#fa6945'
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace'

type Pt = readonly [number, number]
const JOINTS = ['head', 'neck', 'hip', 'le', 'lh', 're', 'rh', 'lk', 'lf', 'rk', 'rf'] as const
type Joint = (typeof JOINTS)[number]
type Pose = Record<Joint, Pt>
type Rel = Omit<Pose, 'hip'>

// Poses relative to the hip, facing right, about 72 units tall standing.
const LEGS = { lk: [-2, 15], lf: [-4, 30], rk: [3, 15], rf: [5, 30] } as const
const POSES = {
  stand: { head: [0, -42], neck: [0, -34], le: [5, -21], lh: [9, -11], re: [-4, -21], rh: [-2, -10], ...LEGS },
  hold: { head: [1, -42], neck: [1, -34], le: [9, -24], lh: [12, -28], re: [6, -22], rh: [10, -27], ...LEGS },
  crouch: { head: [5, -34], neck: [4, -26], le: [11, -16], lh: [13, -21], re: [8, -14], rh: [11, -20], lk: [8, 11], lf: [-2, 24], rk: [10, 13], rf: [5, 24] },
  shoot: { head: [1, -42], neck: [0, -34], le: [6, -46], lh: [8, -58], re: [3, -45], rh: [5, -56], lk: [-1, 15], lf: [-3, 30], rk: [3, 15], rf: [4, 30] },
  follow: { head: [1, -42], neck: [0, -34], le: [8, -46], lh: [14, -54], re: [5, -45], rh: [11, -53], lk: [-1, 15], lf: [-3, 30], rk: [3, 15], rf: [4, 30] },
  dribble: { head: [4, -39], neck: [3, -31], le: [-4, -20], lh: [-6, -9], re: [10, -20], rh: [15, -9], lk: [-6, 13], lf: [-10, 28], rk: [9, 12], rf: [13, 28] },
  run1: { head: [6, -40], neck: [5, -32], le: [-4, -20], lh: [-8, -11], re: [12, -21], rh: [17, -12], lk: [10, 10], lf: [6, 26], rk: [-6, 14], rf: [-15, 23] },
  run2: { head: [6, -40], neck: [5, -32], le: [-4, -20], lh: [-8, -11], re: [12, -21], rh: [17, -12], lk: [-6, 14], lf: [-15, 23], rk: [10, 10], rf: [6, 26] },
  reach: { head: [5, -42], neck: [4, -34], le: [-6, -27], lh: [-10, -20], re: [11, -50], rh: [16, -66], lk: [-8, 9], lf: [-4, 24], rk: [8, 6], rf: [3, 21] },
  hang: { head: [2, -42], neck: [2, -34], le: [6, -50], lh: [9, -64], re: [4, -50], rh: [7, -64], ...LEGS },
  guard: { head: [2, -36], neck: [2, -28], le: [12, -24], lh: [22, -30], re: [-6, -22], rh: [-16, -26], lk: [-9, 12], lf: [-14, 26], rk: [10, 12], rf: [14, 26] },
  lunge: { head: [12, -32], neck: [10, -25], le: [20, -18], lh: [28, -14], re: [0, -20], rh: [-6, -14], lk: [8, 10], lf: [12, 26], rk: [-10, 14], rf: [-18, 26] },
  lob: { head: [1, -42], neck: [0, -34], le: [10, -40], lh: [18, -48], re: [8, -38], rh: [16, -46], ...LEGS },
} satisfies Record<string, Rel>
type PoseName = keyof typeof POSES

/** A pose placed in the scene: hip at (x, y), scaled, optionally facing left or tipped over. */
function place(name: PoseName, x: number, y: number, s = 1, flip = false, rot = 0): Pose {
  const [c, n] = [Math.cos((rot * Math.PI) / 180), Math.sin((rot * Math.PI) / 180)]
  const out = { hip: [x, y] } as Partial<Pose>
  for (const [joint, [rx, ry]] of Object.entries(POSES[name]) as [Joint, Pt][]) {
    const [tx, ty] = [rx * c - ry * n, rx * n + ry * c]
    out[joint] = [x + (flip ? -tx : tx) * s, y + ty * s]
  }
  return out as Pose
}
const at = (pose: Pose, joint: Joint, dx = 0, dy = 0): Pt => [pose[joint][0] + dx, pose[joint][1] + dy]

type Key<T> = readonly [number, T]
const times = (keys: readonly Key<unknown>[]) => keys.map(([t]) => t).join(';')
const once = (dur: number) => ({ dur: `${dur}s`, fill: 'freeze' as const, calcMode: 'linear' as const })

/** A stick figure that moves through posed keyframes. */
function Figure({ keys, dur, s = 1, color = CREAM }: { keys: Key<Pose>[]; dur: number; s?: number; color?: string }) {
  const kt = times(keys)
  const anim = (attr: string, joint: Joint, axis: 0 | 1) => <animate attributeName={attr} values={keys.map(([, p]) => p[joint][axis].toFixed(1)).join(';')} keyTimes={kt} {...once(dur)} />
  const bone = (a: Joint, b: Joint) => {
    const p = keys[0][1]
    return (
      <line key={a + b} x1={p[a][0]} y1={p[a][1]} x2={p[b][0]} y2={p[b][1]}>
        {anim('x1', a, 0)}{anim('y1', a, 1)}{anim('x2', b, 0)}{anim('y2', b, 1)}
      </line>
    )
  }
  return (
    <g stroke={color} strokeWidth={4.6 * s} strokeLinecap="round" fill="none">
      {bone('neck', 'hip')}{bone('neck', 'le')}{bone('le', 'lh')}{bone('neck', 're')}{bone('re', 'rh')}
      {bone('hip', 'lk')}{bone('lk', 'lf')}{bone('hip', 'rk')}{bone('rk', 'rf')}
      <circle cx={keys[0][1].head[0]} cy={keys[0][1].head[1]} r={6.5 * s} fill={color} stroke="none">
        {anim('cx', 'head', 0)}{anim('cy', 'head', 1)}
      </circle>
    </g>
  )
}

/** The ball, along keyframed points, spinning. */
function Ball({ keys, dur, r = 6.5 }: { keys: Key<Pt>[]; dur: number; r?: number }) {
  const kt = times(keys)
  return (
    <g>
      <circle cx={keys[0][1][0]} cy={keys[0][1][1]} r={r} fill={ORANGE}>
        <animate attributeName="cx" values={keys.map(([, p]) => p[0].toFixed(1)).join(';')} keyTimes={kt} {...once(dur)} />
        <animate attributeName="cy" values={keys.map(([, p]) => p[1].toFixed(1)).join(';')} keyTimes={kt} {...once(dur)} />
      </circle>
      <line x1={keys[0][1][0] - r} y1={keys[0][1][1]} x2={keys[0][1][0] + r} y2={keys[0][1][1]} stroke="#3a1608" strokeWidth={r / 6}>
        <animate attributeName="x1" values={keys.map(([, p]) => (p[0] - r).toFixed(1)).join(';')} keyTimes={kt} {...once(dur)} />
        <animate attributeName="x2" values={keys.map(([, p]) => (p[0] + r).toFixed(1)).join(';')} keyTimes={kt} {...once(dur)} />
        <animate attributeName="y1" values={keys.map(([, p]) => p[1].toFixed(1)).join(';')} keyTimes={kt} {...once(dur)} />
        <animate attributeName="y2" values={keys.map(([, p]) => p[1].toFixed(1)).join(';')} keyTimes={kt} {...once(dur)} />
      </line>
    </g>
  )
}

/** Points along a throw from a to b whose top reaches peakY, between times t0 and t1. */
function arc(t0: number, t1: number, a: Pt, b: Pt, peakY: number, n = 10): Key<Pt>[] {
  const c: Pt = [(a[0] + b[0]) / 2, 2 * peakY - (a[1] + b[1]) / 2]
  return Array.from({ length: n + 1 }, (_, i) => {
    const u = i / n
    const p: Pt = [(1 - u) ** 2 * a[0] + 2 * (1 - u) * u * c[0] + u * u * b[0], (1 - u) ** 2 * a[1] + 2 * (1 - u) * u * c[1] + u * u * b[1]]
    return [t0 + (t1 - t0) * u, p] as const
  })
}

/** A side-on hoop: pole, backboard, net that swishes at `swish`, and the rim in front. */
function Hoop({ x, y, w, s = 1, dur, swish, bend }: { x: number; y: number; w: number; s?: number; dur: number; swish: number; bend?: number }) {
  const board = x + w + 3 * s
  const netKeys = `0;${swish};${(swish + 0.04).toFixed(3)};${(swish + 0.1).toFixed(3)};1`
  return (
    <g>
      <path d={`M${board + 22 * s} 160 V${y - 12 * s} H${board}`} fill="none" stroke="#5f5a55" strokeWidth={4 * s} />
      <line x1={board} y1={y - 30 * s} x2={board} y2={y + 12 * s} stroke={CREAM} strokeWidth={4 * s} strokeLinecap="round" />
      <g transform={`translate(${x + w / 2} ${y})`}>
        <g fill="none" stroke={CREAM} strokeOpacity=".7" strokeWidth={1.3 * s}>
          <animateTransform attributeName="transform" type="scale" values="1 1;1 1;1 1.4;1 1;1 1" keyTimes={netKeys} {...once(dur)} />
          <path d={`M${-w / 2} 0 L${-w * 0.32} ${20 * s} H${w * 0.32} L${w / 2} 0 M${-w * 0.28} 0 L${-w * 0.14} ${20 * s} M0 0 V${20 * s} M${w * 0.28} 0 L${w * 0.14} ${20 * s} M${-w * 0.44} ${9 * s} H${w * 0.44}`} />
        </g>
      </g>
      <g>
        {bend !== undefined && <animateTransform attributeName="transform" type="rotate" values={`0 ${board} ${y};0 ${board} ${y};-9 ${board} ${y};2 ${board} ${y};0 ${board} ${y};0 ${board} ${y}`} keyTimes={`0;${bend};${(bend + 0.03).toFixed(3)};${(bend + 0.1).toFixed(3)};${(bend + 0.16).toFixed(3)};1`} {...once(dur)} />}
        <line x1={x} y1={y} x2={board} y2={y} stroke={ORANGE} strokeWidth={3 * s} strokeLinecap="round" />
      </g>
    </g>
  )
}

/** A word that pops up and fades, like a broadcast graphic. */
function Pop({ x, y, text, t, dur, size = 13 }: { x: number; y: number; text: string; t: number; dur: number; size?: number }) {
  const kt = `0;${t};${(t + 0.03).toFixed(3)};${(t + 0.2).toFixed(3)};${Math.min(0.99, t + 0.28).toFixed(3)};1`
  return (
    <text x={x} y={y} fill={ORANGE} fontFamily={MONO} fontSize={size} fontWeight="700" textAnchor="middle" opacity="0">
      {text}
      <animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes={kt} {...once(dur)} />
    </text>
  )
}

const floor = (y: number) => <rect y={y} width="320" height={160 - y} fill={ORANGE} opacity=".12" />

/* ---------- the plays ---------- */

function Jumper({ dur }: { dur: number }) {
  const g = 150
  const k: Key<Pose>[] = [[0, place('hold', 70, 120)], [0.12, place('crouch', 70, 126)], [0.24, place('shoot', 70, 102)], [0.32, place('follow', 70, 106)], [0.42, place('follow', 70, 120)], [0.6, place('stand', 70, 120)], [1, place('stand', 70, 120)]]
  const release = at(k[2][1], 'lh', 2, -8)
  const ball: Key<Pt>[] = [[0, at(k[0][1], 'lh', 3, -4)], [0.12, at(k[1][1], 'lh', 3, -4)], ...arc(0.24, 0.5, release, [253, 50], 4), [0.58, [253, 80]], [0.68, [253, g - 7]], [0.74, [262, 128]], [0.8, [270, g - 7]], [1, [276, g - 7]]]
  return (
    <>
      {floor(g)}
      <Figure keys={k} dur={dur} />
      <Ball keys={ball} dur={dur} />
      <Hoop x={235} y={58} w={36} dur={dur} swish={0.52} />
      <Pop x={238} y={34} text="+2" t={0.56} dur={dur} />
    </>
  )
}

function Dunk({ dur }: { dur: number }) {
  const s = 1.25
  const g = 154
  const stand = g - 30 * s
  const run = (t: number, i: number) => place(i % 2 ? 'run2' : 'run1', 14 + t * 400, stand + 3, s)
  const runs: Key<Pose>[] = [0, 0.07, 0.14, 0.21, 0.28, 0.35].map((t, i) => [t, run(t, i)] as const)
  const k: Key<Pose>[] = [...runs, [0.42, place('crouch', 168, g - 24 * s, s)], [0.56, place('reach', 214, 96, s)], [0.62, place('reach', 226, 94, s)], [0.66, place('hang', 238, 100, s)], [0.8, place('hang', 238, 102, s)], [0.88, place('crouch', 236, g - 24 * s, s)], [1, place('stand', 232, stand, s)]]
  const dribble: Key<Pt>[] = runs.flatMap(([t, pose]) => {
    const hand = at(pose, 'rh', 4, 2)
    return [[t, hand], [t + 0.035, [hand[0] + 7, g - 8]]] as Key<Pt>[]
  })
  const ball: Key<Pt>[] = [...dribble, [0.42, at(k[6][1], 'lh', 4, -4)], [0.56, at(k[7][1], 'rh', 2, -6)], [0.62, at(k[8][1], 'rh', 2, -4)], [0.66, [248, 52]], [0.74, [248, g - 8]], [0.8, [256, 136]], [0.86, [262, g - 8]], [1, [268, g - 8]]]
  return (
    <>
      {floor(g)}
      <g>
        <animateTransform attributeName="transform" type="translate" values="0 0;0 0;-2 2;2 -1;-1 1;0 0;0 0" keyTimes="0;.62;.64;.66;.68;.7;1" {...once(dur)} />
        <Hoop x={226} y={30} w={42} s={s} dur={dur} swish={0.63} bend={0.62} />
        <Figure keys={k} dur={dur} s={s} />
        <Ball keys={ball} dur={dur} r={7.5} />
      </g>
      <Pop x={150} y={62} text="SLAM!" t={0.63} dur={dur} size={18} />
    </>
  )
}

function Three({ dur }: { dur: number }) {
  const s = 0.55
  const g = 138
  const hip = g - 30 * s
  const k: Key<Pose>[] = [[0, place('hold', 48, hip, s)], [0.14, place('crouch', 48, g - 24 * s, s)], [0.24, place('shoot', 48, hip - 9, s)], [0.32, place('follow', 48, hip - 7, s)], [0.42, place('follow', 48, hip, s)], [1, place('stand', 48, hip, s)]]
  const ball: Key<Pt>[] = [[0, at(k[0][1], 'lh', 2, -2)], [0.14, at(k[1][1], 'lh', 2, -2)], ...arc(0.24, 0.72, at(k[2][1], 'lh', 1, -4), [279, 74], 16, 16), [0.78, [279, 90]], [0.86, [279, g - 4]], [0.9, [284, 130]], [0.95, [288, g - 4]], [1, [290, g - 4]]]
  return (
    <>
      {/* The crowd, far away */}
      {Array.from({ length: 48 }, (_, i) => <circle key={i} cx={6 + i * 6.5} cy={34 + (i % 3) * 7} r="2" fill={CREAM} opacity={0.08 + (i % 4) * 0.03} />)}
      <rect y="56" width="320" height="2" fill={CREAM} opacity=".08" />
      {floor(g)}
      <path d="M80 141 Q 180 128 300 132" fill="none" stroke={CREAM} strokeOpacity=".35" strokeDasharray="4 4" />
      <text x="82" y="154" fill={CREAM} fillOpacity=".4" fontFamily={MONO} fontSize="9">3PT LINE</text>
      <Figure keys={k} dur={dur} s={s} />
      <Ball keys={ball} dur={dur} r={3.6} />
      <Hoop x={272} y={80} w={15} s={0.5} dur={dur} swish={0.73} />
      <Pop x={262} y={56} text="+3" t={0.76} dur={dur} size={15} />
    </>
  )
}

function Crossover({ dur }: { dur: number }) {
  const s = 1.1
  const g = 150
  const hip = g - 28 * s
  const ak: Key<Pose>[] = [[0, place('dribble', 104, hip, s)], [0.14, place('dribble', 106, hip + 1, s)], [0.3, place('dribble', 104, hip, s)], [0.42, place('crouch', 90, g - 24 * s, s)], [0.56, place('hold', 86, g - 30 * s, s)], [1, place('hold', 86, g - 30 * s, s)]]
  const dk: Key<Pose>[] = [[0, place('guard', 196, g - 26 * s, s, true)], [0.3, place('guard', 194, g - 26 * s, s, true)], [0.4, place('lunge', 180, g - 26 * s, s, true)], [0.52, place('stand', 200, 132, s, true, 60)], [0.62, place('stand', 206, 146, s, true, 84)], [1, place('stand', 206, 146, s, true, 84)]]
  const hand = (i: number) => at(ak[i][1], 'rh', 3, 2)
  const ball: Key<Pt>[] = [[0, hand(0)], [0.07, [hand(0)[0] + 3, g - 7]], [0.14, hand(1)], [0.21, [hand(1)[0] + 3, g - 7]], [0.3, hand(2)], [0.36, [100, g - 7]], [0.42, at(ak[3][1], 'lh', 3, -3)], [0.56, at(ak[4][1], 'lh', 3, -4)], [1, at(ak[5][1], 'lh', 3, -4)]]
  return (
    <>
      {floor(g)}
      <Figure keys={dk} dur={dur} s={s} color="#8f887d" />
      <Figure keys={ak} dur={dur} s={s} />
      <Ball keys={ball} dur={dur} r={7} />
      <Pop x={180} y={64} text="ANKLES!" t={0.55} dur={dur} size={16} />
    </>
  )
}

function EuroStep({ dur }: { dur: number }) {
  // Overhead: x across the half court, y up and down it. The hoop is on the right.
  const path: Key<Pt>[] = [[0, [36, 80]], [0.22, [118, 80]], [0.4, [168, 58]], [0.56, [206, 98]], [0.74, [270, 82]], [1, [270, 82]]]
  const ballPath: Key<Pt>[] = [...path.slice(0, 5).map(([t, [x, y]]) => [t, [x + 5, y - 5]] as Key<Pt>), [0.82, [288, 80]], [1, [288, 80]]]
  const d1: Key<Pt>[] = [[0, [166, 82]], [0.36, [166, 80]], [0.46, [168, 62]], [0.6, [176, 66]], [1, [176, 66]]]
  const d2: Key<Pt>[] = [[0, [222, 70]], [0.5, [222, 72]], [0.64, [216, 92]], [1, [222, 90]]]
  const dot = (keys: Key<Pt>[], props: Record<string, string | number>) => (
    <circle cx={keys[0][1][0]} cy={keys[0][1][1]} {...props}>
      <animate attributeName="cx" values={keys.map(([, p]) => p[0]).join(';')} keyTimes={times(keys)} {...once(dur)} />
      <animate attributeName="cy" values={keys.map(([, p]) => p[1]).join(';')} keyTimes={times(keys)} {...once(dur)} />
    </circle>
  )
  return (
    <>
      <rect width="320" height="160" fill="#13110f" />
      <g fill="none" stroke={CREAM} strokeOpacity=".22" strokeWidth="1.2">
        <rect x="8" y="10" width="304" height="140" />
        <line x1="8" y1="10" x2="8" y2="150" />
        <path d="M312 18 H262 A62 62 0 0 0 262 142 H312" />
        <rect x="236" y="56" width="76" height="48" />
        <circle cx="236" cy="80" r="16" />
        <circle cx="8" cy="80" r="22" />
      </g>
      <line x1="300" y1="70" x2="300" y2="90" stroke={CREAM} strokeWidth="2" />
      <circle cx="288" cy="80" r="6" fill="none" stroke={ORANGE} strokeWidth="2" />
      {/* The route, drawn as it's run */}
      <polyline points={path.slice(0, 5).map(([, p]) => p.join(',')).join(' ')} fill="none" stroke={ORANGE} strokeOpacity=".7" strokeWidth="1.6" strokeDasharray="1" pathLength="1" strokeDashoffset="1">
        <animate attributeName="stroke-dashoffset" values="1;0;0" keyTimes="0;.74;1" {...once(dur)} />
      </polyline>
      {dot(d1, { r: 7, fill: 'none', stroke: CREAM, strokeWidth: 2 })}
      {dot(d2, { r: 7, fill: 'none', stroke: CREAM, strokeWidth: 2 })}
      {dot(path, { r: 7, fill: ORANGE, stroke: CREAM, strokeWidth: 1.5 })}
      {dot(ballPath, { r: 3, fill: '#ffd28a' })}
      <circle cx="288" cy="80" r="6" fill="none" stroke={ORANGE} opacity="0">
        <animate attributeName="r" values="6;6;22" keyTimes="0;.82;1" {...once(dur)} />
        <animate attributeName="opacity" values="0;0;.9;0" keyTimes="0;.82;.84;1" {...once(dur)} />
      </circle>
      <Pop x={252} y={36} text="+2" t={0.84} dur={dur} />
    </>
  )
}

function AlleyOop({ dur }: { dur: number }) {
  const s = 0.95
  const g = 150
  const stand = g - 30 * s
  const pk: Key<Pose>[] = [[0, place('hold', 40, stand, s)], [0.1, place('crouch', 40, g - 24 * s, s)], [0.18, place('lob', 40, stand - 2, s)], [0.3, place('stand', 40, stand, s)], [1, place('stand', 40, stand, s)]]
  const fk: Key<Pose>[] = [0, 0.08, 0.16, 0.24, 0.32].map((t, i) => [t, place(i % 2 ? 'run2' : 'run1', 110 + t * 220, stand + 3, s)] as const)
  fk.push([0.4, place('crouch', 190, g - 24 * s, s)], [0.54, place('reach', 222, 92, s)], [0.6, place('reach', 228, 90, s)], [0.64, place('hang', 236, 96, s)], [0.78, place('hang', 236, 98, s)], [0.86, place('crouch', 234, g - 24 * s, s)], [1, place('stand', 230, stand, s)])
  const ball: Key<Pt>[] = [[0, at(pk[0][1], 'lh', 3, -4)], [0.1, at(pk[1][1], 'lh', 3, -4)], ...arc(0.18, 0.56, at(pk[2][1], 'lh', 3, -4), at(fk[6][1], 'rh', 2, -4), 6, 12), [0.6, at(fk[7][1], 'rh', 2, -4)], [0.64, [250, 58]], [0.72, [250, g - 7]], [0.78, [258, 136]], [0.84, [264, g - 7]], [1, [270, g - 7]]]
  return (
    <>
      {floor(g)}
      <Hoop x={232} y={46} w={36} s={s} dur={dur} swish={0.62} bend={0.61} />
      <Figure keys={pk} dur={dur} s={s} color="#8f887d" />
      <Figure keys={fk} dur={dur} s={s} />
      <Ball keys={ball} dur={dur} r={6.5} />
      <Pop x={150} y={64} text="OOP!" t={0.62} dur={dur} size={15} />
    </>
  )
}

const CLIPS: { cam: string; move: string; dur: number; Play: (p: { dur: number }) => ReactNode }[] = [
  { cam: 'CAM 1 · SIDE', move: 'Pull-up jumper', dur: 3.2, Play: Jumper },
  { cam: 'CAM 2 · BASELINE', move: 'Tomahawk dunk', dur: 3.6, Play: Dunk },
  { cam: 'CAM 3 · WIDE', move: 'Deep three', dur: 3.6, Play: Three },
  { cam: 'CAM 4 · ISO', move: 'Crossover', dur: 3.4, Play: Crossover },
  { cam: 'CAM 5 · OVERHEAD', move: 'Euro step', dur: 3.8, Play: EuroStep },
  { cam: 'CAM 6 · SIDE', move: 'Alley-oop', dur: 3.8, Play: AlleyOop },
]
const HOLD = 1.1 // seconds each play rests on its last frame before the next camera

/** The highlight reel: one play at a time, cycling only while it's on screen. */
export function HoopReel() {
  const ref = useRef<HTMLDivElement>(null)
  const [clip, setClip] = useState(0)
  const [live, setLive] = useState(false)
  const still = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

  useEffect(() => {
    const el = ref.current
    if (!el || still) return
    const seen = new IntersectionObserver(([entry]) => setLive(entry.isIntersecting))
    seen.observe(el)
    return () => seen.disconnect()
  }, [still])

  useEffect(() => {
    if (!live) return
    const timer = window.setTimeout(() => setClip((c) => (c + 1) % CLIPS.length), (CLIPS[clip].dur + HOLD) * 1000)
    return () => window.clearTimeout(timer)
  }, [live, clip])

  const { move, dur, Play } = CLIPS[clip]
  return (
    <div ref={ref} className="cam">
      <ClipSvg key={`${clip}-${live}`} live={live} dur={dur}>
        <Play dur={dur} />
      </ClipSvg>
      <span className="cam-label mono" aria-hidden="true"><i /><b>{move}</b></span>
    </div>
  )
}

/** One clip's SVG. Its clock runs only while the reel is live; reduced motion shows a still. */
function ClipSvg({ children, live, dur }: { children: ReactNode; live: boolean; dur: number }) {
  const ref = useRef<SVGSVGElement>(null)
  useEffect(() => {
    const svg = ref.current
    if (!svg) return
    if (live) svg.unpauseAnimations()
    else {
      svg.pauseAnimations()
      svg.setCurrentTime(dur * 0.62)
    }
  }, [live, dur])
  return (
    <svg ref={ref} className="scene" viewBox="0 0 320 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="320" height="160" fill="#0e0d0c" />
      {children}
    </svg>
  )
}
