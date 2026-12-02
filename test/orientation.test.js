import test from 'node:test'
import assert from 'node:assert/strict'

const orientation = await import('../src/orientation.js').catch(() => ({}))

test('a moderate phone tilt produces a clear but bounded parallax input', () => {
  assert.equal(typeof orientation.tiltFromDelta, 'function')
  const tilt = orientation.tiltFromDelta(15, -15)
  assert.ok(tilt.x >= 0.85 && tilt.x <= 1)
  assert.ok(tilt.y >= 0.85 && tilt.y <= 1)
  const edge = orientation.tiltFromDelta(40, -40)
  assert.deepEqual(edge, { x: 1, y: 1 })
})
