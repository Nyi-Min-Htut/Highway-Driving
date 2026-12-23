import { specs, hubPosition } from './fleet.js'
import { clamp, angle, approach } from './streets.js'
import { onSpur, surface } from './tour.js'

// Signed deviations from the road tangent, metres. The renderer uses
// these same positions to paint potholes and raised crossing strips.
export const defects = [
  [1830, 1.23, -0.077, 0.62],
  [1895, -2.8, -0.054, 0.71],
  [10560, 6.8, -0.084, 0.72],
  [10680, -5.2, -0.065, 0.61],
]
export const pools = [
  [1520, 2],
  [1844, 2],
  [3198, -2],
  [8940, 6],
]
export const bumps = [132, 2910, 8648, 11476]
export function relief(d, r, type) {
  let y = 0
  for (const [z, x, depth, radius] of defects) {
    const u = ((d - z) ** 2 + (r - x) ** 2) / (radius * radius)
    if (u < 1) y += depth * (1 - u) ** 2
  }
  for (const z of bumps) if (Math.abs(d - z) < 0.79) y += 0.032 * (1 + Math.cos(3.98 * (d - z)))
  const a =
    type === 'Gravel'
      ? 0.025
      : type === 'Dirt'
        ? 0.035
        : type === 'Broken asphalt'
          ? 0.022
          : type === 'Rough asphalt'
            ? 0.009
            : 0.0013
  return (
    y +
    a *
      (0.42 * Math.sin(2.51 * d + r * 1.1) +
        0.31 * Math.sin(6.62 * d - r * 3) +
        0.27 * Math.cos(12.6 * d + r * 5))
  )
}
function init(c, m) {
  const mass = m.mass || 1550 * (m.weight || 1),
    base = m.wheelbase || 2.76,
    track = (m.frontTrack + m.rearTrack) / 2
  const unsprung = clamp(mass * 0.028, 30, 54),
    sprung = mass - 4 * unsprung
  const hz = Math.max(1.5, m.frequency || 1.6),
    k = sprung * 0.25 * (2 * Math.PI * hz) ** 2
  const damping = (0.42 + 0.5 * (m.damping || 0.35)) * Math.sqrt(k * sprung)
  const wheels = [-1, 1, -1, 1].map((side, i) => ({
    x: hubPosition(m, i < 2, side).x,
    z: -hubPosition(m, i < 2, side).z,
    y: 0,
    dy: 0,
    spin: c.wheelAngle,
    omega: c.v / (m.radius || 0.34),
    compression: 0,
    contact: true,
    load: (mass * 9.81) / 4,
    steer: 0,
  }))
  return (c.ride = {
    kind: c.kind,
    wheels,
    unsprung,
    sprung,
    k,
    damping,
    mass,
    base,
    track,
    heave: 0,
    v: 0,
    roll: 0,
    pitch: 0,
    dr: 0,
    dp: 0,
    accel: 0,
  })
}

// Coupled sprung body and four unsprung masses, integrated about static
// equilibrium. Positive local z points forward, x to the right.
export function contacts(c, q, dt, rain, demand, brake, handbrake, sport) {
  const m = specs[c.kind],
    a = c.ride?.kind === c.kind ? c.ride : init(c, m)
  const { wheels, mass, sprung, unsprung, base, track, k, damping } = a
  const travel = m.travel || 0.13,
    speed = Math.abs(c.v),
    radius = m.radius || 0.34
  const rel = q ? angle(c.h - q.h) : 0,
    cs = Math.cos(rel),
    sn = Math.sin(rel)
  const count = Math.max(1, Math.ceil(dt * 300)),
    step = dt / count
  const down = speed ** 2 * (c.kind === 22 ? 1.05 : c.kind === 13 ? 0.53 : 0.06)
  const rest = (sprung * 9.81) / 4
  const input = clamp(c.turn + c.pull * Math.min(speed / 12, 1), -1, 1)
  const steer = (input * (sport ? 0.68 : 0.61)) / (1 + speed * speed * 0.0021)
  const turnRadius = base / Math.max(0.001, Math.tan(Math.abs(steer)))
  const cg = m.height ? m.height * 0.36 : 0.56
  a.bump = 0
  for (const w of wheels) {
    w.steer = w.z > 0 ? Math.sign(steer) * Math.atan(base / (turnRadius - w.x * Math.sign(steer))) : 0
    const d = q ? q.d + (w.z * cs + w.x * sn) : c.z - w.z
    const r = q ? q.r + w.x * cs - w.z * sn : c.x + w.x
    w.type = q ? (onSpur({ d, r }) ? 'Gravel' : surface(d)) : 'Asphalt'
    w.water = q && rain > 0.18 && pools.some(([z, x]) => ((d - z) / 3.8) ** 2 + ((r - x) / 1.57) ** 2 < 1)
    w.ground = q ? relief(d, r, w.type) : 0.001 * Math.sin(d * 4 + r)
  }
  for (let j = 0; j < count; j++) {
    let vertical = -down,
      roll = clamp(-c.yaw * c.v, -10, 10) * sprung * cg,
      pitch = clamp(a.accel, -10, 10) * sprung * cg * 0.76
    for (const w of wheels) {
      const body = a.heave + a.roll * w.x + a.pitch * w.z
      w.compression = clamp(w.y - body, -travel, travel)
      w.velocity = w.dy - a.v - a.dr * w.x - a.dp * w.z
    }
    for (let i = 0; i < wheels.length; i++) {
      const w = wheels[i]
      const u = w.compression
      w.spring = k * u
      w.damper = damping * (1 + 0.12 * Math.max(0, 1 - speed)) * w.velocity * (w.velocity < 0 ? 1.18 : 0.89)
      const antiRoll = (u - wheels[i ^ 1].compression) * k * 0.55
      const limit = clamp(w.y - a.heave - a.roll * w.x - a.pitch * w.z, -0.28, 0.28) - u
      const force = Math.max(-rest, w.spring + w.damper + antiRoll + limit * 175000)
      w.load = c.air ? 0 : Math.max(0, (mass * 9.81) / 4 + (w.ground - w.y) * 194000 - w.dy * 480)
      w.contact = w.load > 1
      w.dy += ((w.load - (mass * 9.81) / 4 - force) * step) / unsprung
      w.y = clamp(w.y + w.dy * step, -travel, travel)
      if (Math.abs(w.y) >= travel) w.dy = 0
      vertical += force
      roll += force * w.x
      pitch += force * w.z
      a.bump = Math.max(a.bump, Math.abs(w.velocity))
    }
    a.v += (vertical * step) / sprung
    a.dr += (roll * step) / (sprung * track ** 2 * 0.23)
    a.dp += (pitch * step) / (sprung * base ** 2 * 0.24)
    a.heave = clamp(a.heave + a.v * step, -0.18, 0.16)
    // Discard outward speed at the stops so it cannot accumulate during jumps.
    if ((a.heave === -0.18 && a.v < 0) || (a.heave === 0.16 && a.v > 0)) a.v = 0
    a.roll = clamp(a.roll + a.dr * step, -0.135, 0.135)
    a.pitch = clamp(a.pitch + a.dp * step, -0.115, 0.115)
    if (a.roll * Math.sign(a.dr) >= 0.135) a.dr = 0
    if (a.pitch * Math.sign(a.dp) >= 0.115) a.dp = 0
  }
  let thrust = 0,
    braking = 0,
    grip = 0
  const powered = m.drive || 'RWD',
    torque = m.nm
  const gear = Math.max(1, c.gear)
  const reduction =
    m.gearbox === 'EV'
      ? 9.3
      : m.gearbox?.includes('CVT')
        ? clamp(107 / (speed + 3), 2.3, 16)
        : [0, 13.6, 9, 6.6, 5, 3.9, 3.15, 2.65][gear]
  const launchForce = m.launchForce ?? Infinity
  const peak = m.kw
  const drive =
    demand *
    (m.gearbox?.includes('CVT') ? 0.93 : 0.87) *
    Math.min(launchForce, (torque * reduction * 0.93) / radius, (peak * 930) / Math.max(speed, 1)) *
    (c.shift > 0 ? 0.53 : 1)
  for (const w of wheels) {
    const rough = w.type === 'Gravel' || w.type === 'Dirt'
    const mu =
      (rough ? 0.71 : c.kind === 22 ? 1.14 : c.kind === 16 ? 1.17 : c.kind === 13 ? 1.14 : 1.05) *
      (1 - 0.36 * rain)
    w.grip = mu * w.load * (w.water ? 1 - rain * clamp(speed / 85, 0, 0.42) : 1)

    const driven = powered === 'AWD' || (powered === 'FWD' ? w.z > 0 : w.z < 0)
    const request = driven && !brake && !handbrake ? drive / (powered === 'AWD' ? 4 : 2) : 0
    const brakeDemand = handbrake && w.z < 0 ? mass * 5 : brake ? mass * (w.z > 0 ? 3.94 : 2.45) : 0
    const slip = (w.omega * radius - c.v) / Math.max(2, speed)
    w.abs = brake && speed > 2 && (Math.abs(slip) > 0.14 || brakeDemand > w.grip)
    // Leave lateral grip for steering, especially during an AWD launch.
    const driveLimit = w.grip * (0.83 - 0.12 * Math.abs(c.turn))
    w.tc = request > driveLimit
    w.brakeForce = Math.min(brakeDemand, w.grip * (w.abs ? 0.95 : 1))
    w.driveForce = Math.min(request, driveLimit)
    // Reserve only the unused portion of the tire friction circle for turning.
    w.lateralLimit = Math.sqrt(Math.max(0, w.grip ** 2 - (w.driveForce - w.brakeForce) ** 2))
    grip += w.lateralLimit
    const local = c.v - c.yaw * w.x
    w.omega = approach(
      w.omega,
      handbrake && w.z < 0 ? 0 : (local / radius) * (w.abs ? 0.9 : w.tc ? 1.06 : 1),
      w.contact ? 55 : 1.2,
      dt
    )
    w.spin = angle(w.spin - w.omega * dt)
    thrust += w.driveForce
    braking += w.brakeForce
  }
  const drag = 0.612 * (m.cdA || 0.69) * speed ** 2 + mass * 0.134
  a.drive = thrust / mass
  a.brake = braking / mass
  a.drag = drag / mass
  a.grip = clamp(grip / (mass * 9.81), 0.03, 1.3)
  a.input = input
  a.steer = steer
  return a
}
