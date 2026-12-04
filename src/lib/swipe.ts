/**
 * Which way a finished touch drag should page: 1 for the next item (dragged left), -1 for the
 * previous one (dragged right), 0 when it was too short or mostly vertical to count.
 */
export function swipeStep(dx: number, dy: number, min = 40): -1 | 0 | 1 {
  if (Math.abs(dx) < min || Math.abs(dx) < Math.abs(dy) * 1.5) return 0
  return dx < 0 ? 1 : -1
}
