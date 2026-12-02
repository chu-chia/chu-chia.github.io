import test from 'node:test'
import assert from 'node:assert/strict'

const scroll = await import('../src/section-scroll.js').catch(() => ({}))

test('revisiting a section starts its explanation at the heading', () => {
  assert.equal(typeof scroll.resetSectionScroll, 'function')
  const box = { scrollTop: 420 }
  const section = { querySelector: () => box }
  scroll.resetSectionScroll(section)
  assert.equal(box.scrollTop, 0)
})
