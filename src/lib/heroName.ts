// The hero name's lettering, shared by the particle field, the opening title and the opening
// film, so both openings can land exactly on the hero name.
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

export type NameDot = { x: number; y: number; accent: boolean }

const MAX_DOTS = 7000

/** The name as a grid of dots, in CSS pixels from the column's top left. */
export function sampleName(width: number) {
  const { narrow, height } = nameLayout(width)
  const off = document.createElement('canvas')
  off.width = width
  off.height = height
  const ctx = off.getContext('2d', { willReadFrequently: true })!
  paintName(ctx, width, '#fff', '#f00')
  const data = ctx.getImageData(0, 0, width, height).data
  let filled = 0
  for (let i = 3; i < data.length; i += 16) if (data[i] > 128) filled += 4
  const gap = Math.max(narrow ? 1 : 2, Math.ceil(Math.sqrt(filled / MAX_DOTS)))
  const dots: NameDot[] = []
  for (let y = 0; y < height; y += gap) {
    for (let x = 0; x < width; x += gap) {
      const i = (y * width + x) * 4
      if (data[i + 3] >= 128) dots.push({ x, y, accent: data[i + 1] < 100 })
    }
  }
  return { height, dots, size: Math.max(1.2, gap * (narrow ? 1 : 0.72)) }
}
