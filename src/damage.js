import { clamp } from './streets.js'

// Car coordinates are +X right, +Z rear. Store impacts in this frame so a
// parked or re-entered car keeps its own damage, independent of camera or LOD.
export function dent(car, contact, speed) {
  const cos = Math.cos(car.h),
    sin = Math.sin(car.h)
  const dx = contact.x - car.x,
    dz = contact.z - car.z
  const nx = contact.nx * cos + contact.nz * sin
  const nz = contact.nz * cos - contact.nx * sin
  const x = clamp(dx * cos + dz * sin, -1, 1)
  const z = clamp(dz * cos - dx * sin, -2.28, 2.28)
  const strength = clamp((speed - 4) / 40, 0, 1)
  if (!strength) return
  // A corner impact bends that hub. A straight hit crushes the ends
  // without introducing a steering bias. Order is FL, FR, RL, RR.
  const side = x > 0 ? 1 : -1
  const hub = (z > 0 ? 2 : 0) + (side > 0 ? 1 : 0)
  const severity = Math.max(0, strength - 0.24)
  const wheel =
    severity * clamp((Math.abs(x) - 0.24) * 1.51, 0, 1) * clamp(1.4 - Math.abs(Math.abs(z) - 1.39), 0, 1)
  car.hubs[hub] = Math.min(1, car.hubs[hub] + wheel * 1.65)
  car.axle = Math.max(...car.hubs)
  car.pull = (car.hubs[1] - car.hubs[0]) * 0.145 + (car.hubs[2] - car.hubs[3]) * 0.052
  car.glass[z > 0 ? 1 : 0] = Math.min(1, car.glass[z > 0 ? 1 : 0] + Math.max(0, strength - 0.28) * 1.75)
  if (z < -1.1) car.nose = Math.min(1, car.nose + strength)
  if (z > 1.1) car.tail = Math.min(1, car.tail + strength)
  car.dents.push({ x, z, nx, nz, strength })
  if (car.dents.length > 24) car.dents.shift()
}

export function repair(car) {
  car.hp = 100
  car.dents = []
  car.hubs = [0, 0, 0, 0]
  car.glass = [0, 0]
  car.pull = car.axle = car.nose = car.tail = 0
}

// Always deform from the pristine buffer. Nearby surfaces share the same field,
// including the lamp internals and hood. Axles are not part of this buffer.
export function crush(source, output, wear, dents) {
  for (let i = 0; i < source.length; i += 3) {
    const x = source[i],
      y = source[i + 1],
      z = source[i + 2]
    let dx = 0,
      dy = 0,
      dz = 0,
      scuff = 0
    for (const hit of dents) {
      const { nx, nz, strength } = hit
      const along = (hit.x - x) * nx + (hit.z - z) * nz
      const across = (hit.x - x) * nz - (hit.z - z) * nx
      const r =
        (across / (0.83 + strength * 0.97)) ** 2 +
        (Math.max(0, along) / (0.68 + strength * 1.09)) ** 2 +
        ((y - 0.55) / 0.94) ** 2
      if (r >= 1) continue
      const weight = strength * (1 - r) ** 1.72
      // Two intersecting folds produce a buckled edge and a raised hood.
      // Vary the axes with the contact point to avoid a repeating ripple.
      const line = along + 0.24 * across - 0.18 * y
      const buckle = Math.max(0, 1 - 4.2 * Math.abs(line - 0.36))
      const kink = Math.max(0, 1 - 5.9 * Math.abs(across + 0.45 * line - 0.53 * y + 0.11))
      const ridge = Math.abs(Math.sin(5.9 * along + 4.1 * across - 3.1 * y))
      const depth = weight * (0.39 + 0.24 * Math.abs(nz) + 0.09 * kink + 0.046 * ridge)
      dx -= nx * depth
      dz -= nz * depth
      dy += weight * ((y - 0.51) * (0.29 + buckle * 0.65) + kink * 0.081 - 0.044 * ridge)
      scuff += weight * (0.29 + 0.42 * kink + 0.2 * buckle + 0.26 * ridge)
    }
    // At high compression the upper sheet folds over the lower rail,
    // while the lip of the bumper drops away from the body.
    const fold = clamp(Math.abs(dz) * 2.2 - 0.39, 0, 1)
    dy += fold * (y > 0.58 ? 0.17 * Math.min(1, (y - 0.58) * 5) : -0.117 * Math.min(1, (0.58 - y) * 5))
    dx += Math.sign(x) * fold * 0.09 * clamp(Math.abs(x) * 1.4, 0, 1)
    const scale = Math.min(1, 1.02 / (Math.sqrt(dx * dx + dz * dz) || 1))
    output[i] = x + dx * scale
    output[i + 1] = y + clamp(dy, -0.16, 0.46)
    output[i + 2] = z + dz * scale
    wear[i / 3] = Math.min(1, scuff)
  }
}
