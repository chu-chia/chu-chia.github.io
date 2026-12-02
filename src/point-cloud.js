export function decodePointCloud(buffer, count) {
  if (buffer.byteLength < count * 3 * Float32Array.BYTES_PER_ELEMENT) {
    throw new Error('Point cloud data is incomplete')
  }
  return new Float32Array(buffer, 0, count * 3)
}

export async function loadPointCloud(url, count) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Point cloud download failed: ${response.status}`)
  return decodePointCloud(await response.arrayBuffer(), count)
}
