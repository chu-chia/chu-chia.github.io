const clamp = (value) => Math.max(-1, Math.min(1, value))

export function tiltFromDelta(x, y) {
  return { x: clamp(x / 16), y: clamp(-y / 16) }
}
