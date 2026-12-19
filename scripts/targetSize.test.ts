import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

// Target size (WCAG 2.5.8): the case-study pager, the
// side-quest close buttons, and the GitHub/footer links are 18–20px tall as text, so they pad their hit areas up to at least 24px without
// shifting layout (the matching negative margin cancels the padding).
const css = readFileSync(new URL('../src/App.css', import.meta.url), 'utf8')

const padded = (selector: string) => {
  const rule = css.match(new RegExp(`^${selector.replace(/[.]/g, '\\.')} \\{([^}]*)\\}`, 'm'))?.[1] ?? ''
  const pad = Number(rule.match(/padding-block: (\d+)px/)?.[1] ?? 0)
  const margin = Number(rule.match(/margin-block: -(\d+)px/)?.[1] ?? -1)
  return { pad, margin }
}

for (const [selector, textHeight] of [
  ['.detail-foot button', 20],
  ['.drawer-close, .drawer-reset', 19],
  ['.frame-bar a', 19],
  ['.footer a', 19],
] as const) {
  test(`${selector} has a 24px+ target that does not shift layout`, () => {
    const { pad, margin } = padded(selector)
    assert.ok(textHeight + 2 * pad >= 24, `${selector}: ${textHeight + 2 * pad}px`)
    assert.equal(margin, pad, `${selector}: margin-block should cancel padding-block`)
  })
}

test('project card buttons are pills well over 24px tall', () => {
  const rule = css.match(/^\.pcard-cta, \.pcard-links a \{([^}]*)\}/m)?.[1] ?? ''
  const pad = Number(rule.match(/padding: (\d+)px/)?.[1] ?? 0)
  assert.ok(19 + 2 * pad >= 24, `${19 + 2 * pad}px`)
})

test('the assistant close button is a pill at least 24px tall', () => {
  const rule = css.match(/^\.ask-close \{([^}]*)\}/m)?.[1] ?? ''
  assert.ok(Number(rule.match(/min-height: (\d+)px/)?.[1] ?? 0) >= 24)
})
