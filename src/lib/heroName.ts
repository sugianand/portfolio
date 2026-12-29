// The hero name's lettering, shared by the particle field and the opening title so the
// title can land exactly on the hero name.
const LINES = ['Suganeshwara', 'Anand.']
const FAMILY = 'Syne, Arial Black, sans-serif'

export const loadNameFont = () => document.fonts.load('800 100px Syne')

/** The type size and block height for a given column width, in CSS pixels. */
export function nameLayout(width: number) {
  const probe = document.createElement('canvas').getContext('2d')!
  probe.font = `800 100px ${FAMILY}`
  probe.letterSpacing = '-4px'
  const widest = Math.max(...LINES.map((l) => probe.measureText(l).width))
  // Phones get the full width and touching dots, so the name reads as solid type at a glance.
  const narrow = width < 640
  const fontSize = Math.min(220, (width * (narrow ? 0.96 : 0.88) * 100) / widest)
  const lineHeight = fontSize * 0.86
  return { narrow, fontSize, lineHeight, height: Math.ceil(lineHeight * LINES.length + fontSize * 0.12) }
}

/** Draws both lines centered in a column, with the closing full stop in its own color. */
export function paintName(ctx: CanvasRenderingContext2D, width: number, fill: string, stop: string) {
  const { fontSize, lineHeight } = nameLayout(width)
  ctx.font = `800 ${fontSize}px ${FAMILY}`
  ctx.letterSpacing = `${-fontSize * 0.04}px`
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = fill
  ctx.fillText(LINES[0], (width - ctx.measureText(LINES[0]).width) / 2, lineHeight * 0.92)
  const word = LINES[1].slice(0, -1)
  const x0 = (width - ctx.measureText(LINES[1]).width) / 2
  ctx.fillText(word, x0, lineHeight * 1.92)
  ctx.fillStyle = stop
  ctx.fillText('.', x0 + ctx.measureText(word).width, lineHeight * 1.92)
}
