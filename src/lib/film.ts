// The opening film ends on SUGI in gold. These helpers place it on screen and pair every dot
// of that title with a dot of the hero name, so one can turn into the other.

/** Seconds: the gold title has landed and its lights have settled. */
export const TITLE_AT = 25.6
/** Seconds: the last blow has hit, so the song can take over. YouTube needs a moment to start. */
export const SONG_AT = 24.9
/** How much of the film's width the title needs, so narrow screens never crop it. */
const TITLE_SPAN = 0.8

export type Box = { left: number; top: number; width: number; height: number }

/** Fills the screen on wide windows; on tall ones it shrinks only until the title fits. */
export function filmBox(w: number, h: number): Box {
  const width = Math.max(w, Math.min((h * 16) / 9, w / TITLE_SPAN))
  const height = (width * 9) / 16
  return { left: (w - width) / 2, top: (h - height) / 2, width, height }
}

export type Dot = { x: number; y: number }

/** Order that walks a set of dots left to right in columns, and top to bottom in each. */
function columns(dots: readonly Dot[], count: number): number[] {
  const byX = dots.map((_, i) => i).sort((a, b) => dots[a].x - dots[b].x)
  const size = Math.ceil(byX.length / count) || 1
  const out: number[] = []
  for (let i = 0; i < byX.length; i += size) out.push(...byX.slice(i, i + size).sort((a, b) => dots[a].y - dots[b].y))
  return out
}

/** For each target, the index of the source dot that flies to it. Nearby dots stay neighbors. */
export function pairDots(sources: readonly Dot[], targets: readonly Dot[], count = 48): number[] {
  const from = columns(sources, count)
  const pairs = new Array<number>(targets.length)
  columns(targets, count).forEach((target, i) => {
    pairs[target] = from[Math.floor((i * from.length) / targets.length)]
  })
  return pairs
}
