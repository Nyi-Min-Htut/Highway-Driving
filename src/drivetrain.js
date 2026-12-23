import { specs } from './fleet.js'
import { clamp, angle, approach } from './streets.js'

// Redline road speed by gear, in metres per second before upgrades.
const ratios = [0, 0.246, 0.405, 0.59, 0.78, 0.96, 1.19, 1.39]
export function transmission(c, dt, speed, throttle) {
  const v = Math.abs(c.v)
  const m = specs[c.kind],
    max = m.redline || 8100
  const load = v / speed
  if (m.gearbox?.includes('CVT')) {
    c.gear = v < 0.17 ? 0 : c.v < 0 ? -1 : 1
    c.rpm = approach(
      c.rpm,
      !throttle && m.gearbox === 'eCVT' && v < 12 ? 0 : clamp(780 + v * 84 + c.throttle * 3400, 780, max),
      5,
      dt
    )
    return
  }
  if (specs[c.kind].engine === 'Electric') {
    c.gear = v < 0.17 ? 0 : c.v < 0 ? -1 : 1
    c.shift = 0
    c.rpm = approach(c.rpm, load * max, 16, dt)
    return
  }
  const old = c.gear
  c.shift = Math.max(0, c.shift - dt)
  if (v < 0.17) c.gear = 0
  else if (c.v < 0) c.gear = -1
  else if (old <= 0) c.gear = 1
  else if (m.gearbox === '6MT' && c.manual) {
    if (!c.shift && c.requestGear) c.gear = clamp(old + c.requestGear, 1, 6)
    c.requestGear = 0
    if (c.gear !== old) c.shift = 0.23
  } else if (!c.shift) {
    if (load > ratios[old] * 0.945 && old < (m.gearbox === '7DCT' ? 7 : 6)) c.gear++
    if (old > 1 && load < ratios[old - 1] * 0.77) c.gear--
    if (c.gear !== old) c.shift = m.gearbox?.endsWith('DCT') ? 0.085 : 0.153
  }
  const rpm = clamp((max * load) / ratios[Math.max(1, c.gear)], 920 + (throttle ? 480 : 0), max)
  if (c.gear < old && c.gear > 0) c.rpm = Math.min(max, rpm + 230)
  c.rpm = approach(c.rpm, rpm, 19, dt)
}

// Keep yaw, lateral slip, body roll and pitch separate. Two damped springs
// carry over the weight transfer from braking, cornering and ramp landings.
export function corner(c, dt, grip, rain, sand, handbrake, longitudinal) {
  const speed = Math.abs(c.v),
    v = Math.min(48, speed)
  const traction = (1 - 0.28 * rain) * (sand ? 0.67 : 1) * (1 - 0.32 * c.axle)
  const { drive, weight = 1, sz = 1 } = specs[c.kind]
  // Long wheelbases respond more slowly. A front-drive car uses some of
  // its cornering grip to pull itself out of a bend under power.
  const power = c.throttle || 0
  const push = drive === 'FWD' ? 1 - 0.19 * power * Math.min(1, v / 16) : 1
  const lock = ((1.99 - 0.022 * v) * push) / sz
  const rearSlip = drive === 'RWD' ? power * Math.abs(c.turn) * Math.min(1, v / 14) : 0
  const input = clamp(c.turn + c.pull * Math.min(v / 12, 1), -1, 1)
  let target = input * clamp(c.v / 5.7, -1, 1) * lock * (handbrake ? 1.46 : 1) * (0.67 + 0.33 * traction)
  // Rear lock initiates rotation. Ease the tires back into grip on release.
  const kick = handbrake && v > 5 && Math.abs(input) > 0.12 && !c.air
  c.drift = approach(c.drift || 0, kick ? 1 : 0, kick ? 16 : v < 5 || input * c.yaw < 0 ? 11 : 3.5, dt)
  const highway = clamp((speed - 10) / 18, 0, 1) * (1 - c.drift)
  if (c.physical) {
    const limit = ((c.ride.grip * 9.81) / Math.max(4, v)) * (handbrake ? 1.6 : 1)
    // Keep small taps proportional even when the tires hit the grip limit.
    const assist = highway * (1 - 0.45 * rain) * (sand ? 0.4 : 1)
    const responsiveLimit = limit * (1 + 0.85 * assist) * (1 - highway * (1 - Math.abs(input)))
    const requested = (c.v * Math.tan(c.ride.steer)) / c.ride.base
    const rotation = input * Math.sign(c.v) * Math.min(1.85, 34 / Math.max(v, 5))
    target = clamp(requested, -responsiveLimit, responsiveLimit) * (1 - c.drift) + rotation * c.drift
  }
  if (!handbrake) {
    // Soften small corrections most, preserving full steering on tight bends.
    target *= 1 - highway * (0.36 - 0.24 * Math.abs(input))
    if (!c.physical) target *= 1 - highway * 0.27
  }
  c.yaw = approach(c.yaw, target, ((handbrake ? 19 : 22 + 9 * highway) * traction) / Math.sqrt(weight), dt)
  c.h = angle(c.h + c.yaw * dt * (c.air ? 0.07 : 1))
  const delta = angle(c.h - c.dir)
  const recovery = grip * (1 + highway) * traction * (1 - 0.32 * rearSlip)
  c.dir = angle(c.dir + delta * (1 - Math.exp(-dt * (recovery + (2.1 - recovery) * c.drift))))
  c.slip = Math.abs(Math.sin(delta)) * v
  if (c.ride && !c.air) {
    c.ride.accel = clamp(longitudinal, -15, 15)
    c.lean = c.ride.roll
    c.suspension = c.ride.pitch
    return
  }
  const roll = clamp(c.v * c.yaw * 0.00145, -0.052, 0.052) * (c.kind === 2 ? 1.5 : weight)
  const pitch = clamp(longitudinal * 0.0014, -0.046, 0.034)
  c.rollRate += ((roll - c.lean) * 136 - 15 * c.rollRate) * dt
  c.pitchRate += (((c.air ? 0 : pitch) - c.suspension) * 165 - 14 * c.pitchRate) * dt
  c.lean += c.rollRate * dt
  c.suspension += c.pitchRate * dt
}
export function resetDrive(c) {
  Object.assign(c, {
    ride: null,
    physical: false,
    pressure: 0,
    requestGear: 0,
    throttle: 0,
    reverseDelay: 0,
    gear: 0,
    rpm: 920,
    shift: 0,
    yaw: 0,
    slip: 0,
    drift: 0,
    rollRate: 0,
    pitchRate: 0,
    boosting: false,
    braking: false,
    shove: null,
  })
}
