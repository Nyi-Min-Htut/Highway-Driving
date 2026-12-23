import { specs } from './fleet.js'
import { rng } from './streets.js'

// Sound design parameters, not measured exhaust specifications.
// Cylinders, exhaust resonance (Hz at 2400 rpm), pulse variation, level, filter cutoff.
const profiles = {
  I4: [4, 185, 0.17, 0.81, 1550],
  L13A: [4, 210, 0.12, 0.7, 1250],
  I6: [6, 208, 0.09, 0.94, 2050],
  'I6 Turbo': [6, 182, 0.14, 0.93, 1670],
  'V6 Turbo': [6, 156, 0.25, 1, 1740],
  V8: [8, 104, 0.42, 1.1, 1400],
  'V8 Turbo': [8, 121, 0.34, 1, 1480],
  'V8 hybrid': [8, 132, 0.16, 0.54, 980],
  V10: [10, 268, 0.2, 1, 2420],
  V12: [12, 164, 0.09, 0.65, 1150],
}
const cityEngines = ['V10', 'I6', 'V8', 'V8', 'V8', 'I4', 'I4']
export const referenceRPM = 2400
export function exhaustProfile(kind) {
  const engine = specs[kind].engine || cityEngines[kind]
  if (engine === 'Electric') return null
  const [cylinders, resonance, variation, level, cutoff] = profiles[engine]
  const sport = kind === 22 || kind === 12
  return {
    cylinders,
    resonance: resonance * (sport ? 1.12 : 1),
    variation,
    level,
    cutoff: cutoff * (sport ? 1.22 : 1),
  }
}

// One second of four-stroke firing events. Wrap pulse tails into the beginning
// so the loop has no seam. Only playback speed and filtering change per frame.
export function exhaustLoop(kind, rate = 24000) {
  const { cylinders, resonance, variation } = exhaustProfile(kind)
  const random = rng(2189 + kind)
  const data = new Float32Array(rate)
  const count = (referenceRPM / 120) * cylinders
  const banks = Array.from(
    { length: cylinders },
    (_, i) => 1 + variation * (Math.sin((2 * Math.PI * i) / cylinders) + random() - 0.5)
  )
  const tail = Math.round(rate * 0.032)
  const pulse = new Float32Array(tail)
  for (let i = 0; i < tail; i++) {
    const t = i / rate
    const phase = 2 * Math.PI * resonance * t
    pulse[i] =
      Math.exp(-145 * t) * Math.sin(phase) +
      0.56 * Math.exp(-330 * t) * Math.sin(phase * 2.37) +
      0.24 * Math.exp(-590 * t) * Math.sin(phase * 4.81)
  }
  for (let j = 0; j < count; j++) {
    const start = Math.round(((j + (random() - 0.5) * 0.055) * rate) / count) + rate
    const strength = banks[j % cylinders] * (0.8 + 0.4 * random())
    for (let i = 0; i < tail; i++) data[(start + i) % rate] += pulse[i] * strength
  }
  const mean = data.reduce((a, b) => a + b, 0) / rate
  const peak = data.reduce((a, b) => Math.max(a, Math.abs(b - mean)), 0)
  for (let i = 0; i < rate; i++) data[i] = (data[i] - mean) / peak
  return data
}
