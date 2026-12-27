import { bend, len } from './trail.js'

// Integrate once so playback, audio mixing and fixed-frame export share a route.
export const duration = 30.6
const hz = 240
const steps = Math.round(duration * hz)
const positions = new Float64Array(steps + 1)
for (let i = 1; i <= steps; i++) {
  const s = positions[i - 1]
  positions[i] = s + (13.2 - 37 * Math.abs(bend(s + 3))) / len(s) / hz
}
export function progress(seconds) {
  const t = Math.min(steps, Math.max(0, seconds * hz))
  const i = Math.min(steps - 1, Math.floor(t))
  return ((positions[i] + (t - i) * (positions[i + 1] - positions[i])) * 320) / positions[steps]
}
export function timeAt(s) {
  let low = 0,
    high = duration
  for (let i = 0; i < 24; i++) {
    const mid = (low + high) * 0.5
    if (progress(mid) < s) low = mid
    else high = mid
  }
  return s === 0 ? 0 : (low + high) * 0.5
}
