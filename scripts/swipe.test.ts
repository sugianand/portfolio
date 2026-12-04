import assert from 'node:assert/strict'
import { test } from 'node:test'
import { swipeStep } from '../src/lib/swipe.ts'

test('a clear horizontal drag pages; taps and scrolls do not', () => {
  assert.equal(swipeStep(-120, 10), 1, 'drag left shows the next photo')
  assert.equal(swipeStep(120, -10), -1, 'drag right shows the previous photo')
  assert.equal(swipeStep(-20, 0), 0, 'a short nudge is a tap')
  assert.equal(swipeStep(-60, 80), 0, 'a mostly vertical drag is a scroll')
})
