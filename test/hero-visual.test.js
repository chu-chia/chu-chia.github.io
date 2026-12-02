import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'

const visual = await import('../src/hero-visual.js').catch(() => ({}))
const particles = await import('../src/particles.js')

test('particle material does not add overlapping point colors together', () => {
  assert.equal(typeof particles.createParticleMaterial, 'function')
  const material = particles.createParticleMaterial({})
  assert.equal(material.blending, THREE.NormalBlending)
  assert.equal(material.depthWrite, false)
})

test('dense line drawings use fewer, smaller visible points than the motorcycle model', () => {
  assert.equal(typeof visual.heroVisualProfile, 'function')
  const line = visual.heroVisualProfile('tower101')
  const model = visual.heroVisualProfile('ninja')
  assert.ok(line.density > 0 && line.density < 0.25)
  assert.ok(line.size < model.size)
  assert.ok(line.density < model.density)
})

test('every carousel shape has a readable subject label', async () => {
  assert.equal(typeof visual.heroShapeLabel, 'function')
  const { hero } = await import('../src/content.js')
  for (const shape of hero.shapes) {
    assert.ok(visual.heroShapeLabel(shape).length > 0, shape)
  }
  assert.match(visual.heroShapeLabel('tower101'), /101/)
  assert.match(visual.heroShapeLabel('raspi'), /Raspberry Pi/)
})
