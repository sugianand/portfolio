// The opening film: its title must fit every screen, and its dots must map onto the hero name.
import assert from 'node:assert/strict'
import { existsSync, statSync } from 'node:fs'
import { test } from 'node:test'
import { filmBox, pairDots } from '../src/lib/film.ts'

test('the film covers wide screens and never crops the title on narrow ones', () => {
  for (const [w, h] of [[1920, 1080], [1440, 900], [1024, 768], [820, 1180], [390, 844], [2560, 1080]]) {
    const box = filmBox(w, h)
    // SUGI spans 13% to 87% of the frame.
    assert.ok(box.left + box.width * 0.13 >= 0 && box.left + box.width * 0.87 <= w, `${w}x${h}`)
    assert.ok(box.width >= w, `${w}x${h} leaves a gap at the sides`)
    if (w / h >= 1.6) assert.ok(box.height >= h - 0.5, `${w}x${h} should be full bleed`)
  }
})

test('every dot of the name gets a dot of the title, and left stays left', () => {
  const grid = (cols: number, rows: number) => Array.from({ length: cols * rows }, (_, i) => ({ x: i % cols, y: Math.floor(i / cols) }))
  const [from, to] = [grid(60, 20), grid(100, 30)]
  const pairs = pairDots(from, to)
  assert.equal(pairs.length, to.length)
  assert.ok(pairs.every((i) => from[i]))
  const mean = (side: (x: number) => boolean) => {
    const xs = to.flatMap((dot, i) => (side(dot.x) ? [from[pairs[i]].x] : []))
    return xs.reduce((a, b) => a + b, 0) / xs.length
  }
  assert.ok(mean((x) => x < 20) < 15 && mean((x) => x >= 80) > 45)
})

test('the film files exist and stay a reasonable download', () => {
  for (const [file, mb] of [['sugi-1080.webm', 8], ['sugi-1080.mp4', 10], ['sugi-720.mp4', 6], ['title.webp', 0.05], ['first.webp', 0.15]] as const) {
    const url = new URL(`../public/film/${file}`, import.meta.url)
    assert.ok(existsSync(url), file)
    assert.ok(statSync(url).size < mb * 1e6, `${file} is ${(statSync(url).size / 1e6).toFixed(1)} MB`)
  }
})
