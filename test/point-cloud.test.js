import test from 'node:test'
import assert from 'node:assert/strict'

const pointCloud = await import('../src/point-cloud.js').catch(() => ({}))

test('point cloud decoder returns the requested prefix of complete xyz points', () => {
  assert.equal(typeof pointCloud.decodePointCloud, 'function')
  const buffer = new Float32Array([1, 2, 3, 4, 5, 6]).buffer
  assert.deepEqual([...pointCloud.decodePointCloud(buffer, 1)], [1, 2, 3])
  assert.deepEqual([...pointCloud.decodePointCloud(buffer, 2)], [1, 2, 3, 4, 5, 6])
})

test('point cloud decoder rejects truncated data', () => {
  assert.throws(() => pointCloud.decodePointCloud(new Float32Array([1, 2, 3]).buffer, 2), /point cloud/i)
})
