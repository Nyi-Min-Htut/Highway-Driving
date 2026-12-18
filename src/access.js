import { specs } from './fleet.js'
import { angle, clamp, dist, heading, offset, rampLocal, nearestRoad } from './streets.js'
import { holster } from './ledger.js'
import { resetDrive } from './drivetrain.js'

// Cabin measurements in the car's own frame (+X right, +Z rear). The same
// hinge and seat coordinates drive the bodywork, walking path and animation.
export const cabins = [
  // hinge x, z, trailing edge, sill height, belt line, hip height, seat z, half length
  [0.87, -0.93, 0.395, 0.27, 0.8, 0.21, 0.228, 2.35],
  [0.86, -0.895, 0.365, 0.33, 0.98, 0.407, 0.268, 2.45],
  [0.896, -0.68, 0.46, 0.41, 1.1, 0.608, 0.25, 2.34],
  [0.86, -0.895, 0.365, 0.33, 0.98, 0.46, 0.31, 2.45],
  [0.9, -0.285, 0.814, 0.31, 0.83, 0.288, 0.667, 2.46],
  [0.89, -0.765, 0.35, 0.34, 0.96, 0.417, 0.22, 2.54],
  [0.863, -0.624, 0.42, 0.31, 1, 0.47, 0.22, 2.1],
].map(([x, z, edge, sill, belt, hip, seat, length]) => ({ x, z, edge, sill, belt, hip, seat, length }))
for (const { base, sx, sy, sz, length, cabinShift = 0 } of specs.slice(7)) {
  const m = cabins[base]
  cabins.push({
    ...m,
    x: m.x * sx,
    z: (m.z + cabinShift) * sz,
    edge: (m.edge + cabinShift) * sz,
    belt: m.belt * sy,
    seat: (m.seat + cabinShift) * sz,
    hip: m.hip * sy - (sy < 1 ? 0.045 : 0),
    length: length ? length / 2 : m.length * sz,
  })
}
for (const [id, model] of specs.entries()) {
  const m = cabins[id]
  m.length = model.length / 2
  if (model.door) Object.assign(m, model.door)
}
Object.assign(cabins[12], {
  x: 0.803,
  z: -0.779,
  edge: 0.553,
  sill: 0.29,
  belt: 0.894,
  hip: 0.409,
  seat: 0.149,
  driverX: 0.316,
})
const mix = (a, b, t) => a + (b - a) * t
function ease(t, from, to) {
  const u = clamp((t - from) / (to - from), 0, 1)
  return u * u * (3 - 2 * u)
}
const pulse = (t, a, b, c) => ease(t, a, b) * (1 - ease(t, b, c))
const local = (car, x, z) => offset(car, car.h, x, -z)

export function doorTransform(car) {
  const u = car.door || 0
  const side = car.doorSide || -1
  const { base = car.kind, cabinShift = 0 } = specs[car.kind]
  const { x, z } = cabins[specs[car.kind].asset ? car.kind : base]
  const scissor = car.kind === 0
  return {
    x: side * x,
    z: z + cabinShift,
    y: scissor ? 0.62 : 0,
    pitch: scissor ? -1.22 * u : 0,
    yaw: side * u * (scissor ? 0.24 : 1.16),
    out: scissor ? side * 0.16 * ease(u, 0, 0.45) : 0,
  }
}

export function seated(car) {
  const m = cabins[car.kind]
  const grips = {}
  if (car.kind === 12)
    for (const side of [-1, 1]) {
      const a = car.turn * 1.25,
        dx = -side * 0.17 * Math.cos(a),
        dy = side * 0.17 * Math.sin(a)
      grips[side] = { ...local(car, 0.312 + dx, -0.244 - 0.22 * dy), y: car.y + 0.752 + dy, weight: 1 }
    }
  return {
    ...local(car, m.driverX ?? -0.366, m.seat),
    h: car.h,
    pose: { grips, seat: 1, hip: m.hip, steer: car.turn, roll: car.lean, base: car.y },
  }
}

// Walk around either bumper if approaching from the other side. Sampling
// the short segments also rejects a path through a wall or a second car.
function plan(s, car, side, exit, clear) {
  const m = cabins[car.kind]
  const door = local(car, side * 1.48, m.edge + 0.08)
  const space = (q) =>
    clear(q) &&
    !s.cars.some((c) => {
      if (car === c || !c.active || dist(c, q) > 3.3) return false
      const { right, forward } = rampLocal(c, q)
      return Math.abs(right) < 1.28 && Math.abs(forward) < cabins[c.kind].length + 0.26
    })
  if (![door, local(car, side * 1.86, m.z + 0.53), local(car, side * 2.04, 0)].every(space)) return
  if (exit) return { path: [] }
  const { right, forward } = rampLocal(car, s.hero)
  const bumper = m.length + 0.51
  const approaches = [forward > 0 ? -bumper : bumper, forward > 0 ? bumper : -bumper]
  for (const rear of approaches) {
    const path = []
    if (right * side < 1.22) {
      if (right * side < -1.05 && Math.abs(forward) < bumper) path.push(local(car, -side * 1.48, rear))
      else if (Math.abs(forward) >= m.length && forward * rear > 0) continue
      path.push(local(car, side * 1.48, rear))
    }
    path.push(door)
    let prev = s.hero
    if (
      path.every((q) => {
        const n = Math.max(1, Math.ceil(dist(prev, q) / 0.4))
        for (let i = 1; i <= n; i++)
          if (!space({ x: mix(prev.x, q.x, i / n), z: mix(prev.z, q.z, i / n) })) return false
        prev = q
        return true
      })
    )
      return { path }
  }
}

export function beginAccess(s, car, clear) {
  const exit = !!s.car
  const driver = !exit && !car.parked
  let side = specs[car.kind].rhd ? 1 : -1
  let route = plan(s, car, side, exit, clear)
  if (!route && !driver) {
    side = -side
    route = plan(s, car, side, exit, clear)
  }
  if (!route) {
    s.announce('Door blocked', exit ? 'Pull away from the obstruction' : 'Find a clear door')
    return
  }
  const p = s.hero
  holster(p)
  Object.assign(p, { wave: -30, speed: 0, move: 0, vy: 0, jump: 0 })
  resetDrive(car)
  Object.assign(car, {
    door: 0,
    doorSide: side,
    v: 0,
    turn: 0,
    lean: 0,
    suspension: 0,
    braking: driver,
    wait: 0,
  })
  if (driver) car.driver ??= { look: s.cars.indexOf(car) + 1 }
  s.access = {
    car,
    side,
    exit,
    driver: driver ? car.driver : null,
    ...route,
    stage: exit ? 'open' : 'approach',
    elapsed: 0,
    blocked: false,
  }
  if (exit) Object.assign(p, seated(car))
  s.signal('frameDoor')
}
export function interruptAccess(s) {
  const a = s.access
  if (!a) return
  a.car.door = 0
  a.car.braking = false
  if (a.driver) a.driver.pose = null
  s.hero.pose = null
  s.hero.speed = s.hero.move = 0
  s.access = null
}
export function respond(s) {
  const a = s.access
  if (a.stage === 'approach') {
    interruptAccess(s)
    return
  }
  if (a.stage === 'resist' && !a.blocked) {
    a.blocked = true
    s.signal('guard')
  }
}
function walkToDoor(s, a, dt) {
  const p = s.hero,
    q = a.path[0]
  const d = dist(p, q),
    travel = Math.min(d, dt * 3.35)
  if (d > 0.001) {
    const h = heading(p, q)
    p.h = angle(p.h + angle(h - p.h) * (1 - Math.exp(-dt * 16)))
    Object.assign(p, offset(p, h, 0, travel))
    p.speed = travel / dt
    p.move = 1
    const step = Math.floor(p.cycle / Math.PI)
    p.cycle += travel * 3.9
    if (step !== Math.floor(p.cycle / Math.PI)) s.signal('foot')
  }
  if (travel >= d && a.path.length === 1) {
    p.speed = p.move = 0
    a.stage = 'open'
    a.arrival = p.h
  } else if (travel >= d) a.path.shift()
}

function witnesses(s, car) {
  let caller
  for (const p of s.people) {
    const d = dist(p, car)
    if (d > 22 || p.cross || p.panic > s.time) continue
    p.wave = -30
    p.chatUntil = p.talk = 0
    if (d < 8 || (p.cycle % 3 < 1 && d < 15)) {
      p.panic = s.time + 3.7
      p.flee = car
    } else {
      p.attention = s.time + 4.6
      p.watch = car
      if (!caller || d < dist(caller, car)) caller = p
    }
  }
  if (caller) caller.call = s.time + 5
  return caller
}

// Seat, planted foot and hand targets share the door's motion in both
// directions. Keep the outside foot down until the hips clear the sill.
function climb(p, a, u) {
  const { car, side } = a,
    m = cabins[car.kind]
  const slide = ease(u, 0.08, 0.92)
  const x = mix(side * 1.38, m.driverX ?? -0.366, slide)
  const z = mix(m.edge - 0.02, m.seat, slide) - 0.23 * Math.sin(Math.PI * slide)
  const duck = pulse(u, 0, 0.38, 0.94)
  Object.assign(p, local(car, x, z), {
    h: car.h + side * (1.43 * (1 - ease(u, 0.33, 1)) - 1.36 * (1 - ease(u, 0, 0.3))),
    pose: {
      seat: ease(u, 0.12, 0.8),
      hip: m.hip,
      base: car.y,
      duck,
      leg: side,
      stepIn: pulse(u, 0, 0.31, 0.85),
    },
  })
}
function place(p, a, x, rear, facing, pose) {
  Object.assign(p, local(a.car, a.side * x, cabins[a.car.kind].edge + rear), {
    h: a.car.h - a.side * facing,
    pose,
  })
}

function tussle(s, a, t) {
  const { car, driver, blocked } = a,
    p = s.hero
  const shove = pulse(t, 1.37, 1.63, 1.94)
  const punch = pulse(t, 1.89, 2.12, 2.43)
  const recoil = pulse(t, 1.63, 1.84, 2.07)
  const fall = ease(t, 2.12, 2.78)
  const pull = ease(t, 0.57, 1.35)
  const switchSide = ease(t, 2.23, 2.77)
  const guard = ease(t, 0.57, 1.22) * (1 - switchSide)
  const hold = pulse(t, 0.5, 0.9, 1.58)
  const reach = pulse(t, 0.52, 0.83, 1.37)
  place(
    p,
    a,
    1.48 - 0.31 * reach + 0.23 * pull + (blocked ? 0.08 : 0.29) * recoil - 0.33 * switchSide,
    0.08 + 0.5 * pull + 0.19 * recoil - 0.16 * punch - 0.6 * switchSide,
    1.23 - 0.75 * pull - 0.41 * switchSide,
    {
      guard,
      reach: hold,
      duck: reach * 0.76,
      strike: punch,
      recoil: blocked ? recoil * 0.18 : recoil,
      brace: blocked ? pulse(t, 1.17, 1.57, 1.96) : 0,
    }
  )
  if (t < 1.35) {
    climb(driver, a, 1 - pull)
    driver.h = car.h - (1.2 * ease(t, 0.3, 0.88) + 1.43 * pull)
    driver.pose.guard = guard
    driver.pose.reach = hold * 0.5
  } else {
    const kneel = pulse(t, 2.3, 2.88, 3.91)
    place(
      driver,
      a,
      1.38 + 0.06 * shove + 0.74 * fall,
      -0.02 + 0.1 * shove - 0.035 * punch + 0.85 * fall,
      -2.63 + 2.14 * fall,
      {
        guard: 1 - fall,
        strike: shove,
        recoil: pulse(t, 2.12, 2.35, 2.75),
        fall: kneel,
        brace: pulse(t, 2.36, 2.83, 3.62),
      }
    )
    // Aim the pushing hand at the opponent's shoulder, including the
    // guard and recoil motion, rather than swinging past a fixed point.
    if (shove > 0) driver.pose.contact = { ...offset(p, p.h, -0.087, 0.115), y: 1.31, weight: shove }
    if (punch > 0) p.pose.contact = { ...offset(driver, driver.h, -0.072, 0.105), y: 1.398, weight: punch }
  }
}

function releaseDriver(s, a) {
  const p = a.driver,
    road = nearestRoad(p)
  const away = heading(road, p)
  const curb = offset(road, away, 0, 12.5)
  const rear = cabins[a.car.kind].length + 0.62
  const detour = local(a.car, -1.6, rear)
  const around = local(a.car, 1.6, rear)
  const along = road.r.vertical ? Math.PI : Math.PI / 2
  Object.assign(p, {
    center: curb,
    speed: 0,
    pace: 1.46,
    path: along,
    range: 19,
    cycle: 0,
    pause: 0,
    flee: a.car,
    panic: s.time + 3.1,
    escapePath: rampLocal(a.car, curb).right > 0 ? [detour, around, curb] : [curb],
    pose: null,
  })
  s.people.push(p)
  a.car.driver = null
}

// Transform the inner pull or exterior latch around the same two axes as
// the moving door. Apply the body proportions after the hinge rotation.
function reachDoor(p, car, inside, weight) {
  if (weight <= 0) return
  const { base = car.kind, sx = 1, sy = 1, sz = 1 } = specs[car.kind]
  const m = cabins[specs[car.kind].asset ? car.kind : base],
    side = car.doorSide
  const hinge = doorTransform(car)
  const x = inside ? -side * 0.14 : 0
  const y = m.belt - hinge.y - (inside ? 0.17 : 0.075)
  const z = inside ? (m.edge - m.z) * 0.52 : m.edge - m.z - 0.19
  const pitched = z * Math.cos(hinge.pitch) + y * Math.sin(hinge.pitch)
  const pos = local(
    car,
    sx * (hinge.x + hinge.out + x * Math.cos(hinge.yaw) + pitched * Math.sin(hinge.yaw)),
    sz * (hinge.z + pitched * Math.cos(hinge.yaw) - x * Math.sin(hinge.yaw))
  )
  p.pose.handle = {
    ...pos,
    y: car.y + sy * (hinge.y + y * Math.cos(hinge.pitch) - z * Math.sin(hinge.pitch)),
    weight,
    side: inside ? -side : side,
  }
}

export function updateAccess(s, dt) {
  const a = s.access,
    { car, driver, side, exit } = a,
    p = s.hero,
    m = cabins[car.kind]
  if (a.stage === 'approach') {
    walkToDoor(s, a, dt)
    return
  }
  const prev = a.elapsed,
    t = (a.elapsed += dt)
  const crossed = (at) => prev < at && t >= at
  const start = driver ? 2.77 : 0.55
  const end = start + (side === (specs[car.kind].rhd ? 1 : -1) ? 0.85 : 1.14)
  const finish = end + 0.43
  if (crossed(0.145)) s.signal('latch')
  car.door = ease(t, 0.14, 0.59) * (1 - ease(t, end - 0.02, finish - 0.045))
  if (driver) {
    if (crossed(0.49)) {
      a.caller = witnesses(s, car)
      s.signal('protest')
    }
    if (crossed(1.64)) {
      s.signal(a.blocked ? 'guard' : 'scuffle')
      if (!a.blocked) {
        p.hp = Math.max(1, p.hp - 4)
        s.hit = 0.16
      }
    }
    if (crossed(2.12)) {
      s.signal('scuffle')
      s.hit = 0.1
    }
    if (crossed(2.81)) s.signal('land')
    a.stage = t < 0.61 ? 'open' : t < 1.64 ? 'resist' : t < start ? 'pull' : 'enter'
    tussle(s, a, t)
  }
  if (exit || t >= start) {
    const u = clamp((t - start) / (end - start), 0, 1)
    climb(p, a, exit ? 1 - u : u)
    a.stage = t >= end ? 'close' : t >= start ? (exit ? 'exit' : 'enter') : 'open'
    if (exit && t > end) {
      const step = ease(t, end, finish)
      place(p, a, 1.38 + 0.66 * step, mix(-0.02, -m.edge, step), 0.07 * (1 - step), {})
    }
  } else if (!driver || t < 0.55) {
    const facing = car.h - side * 1.23
    const turn = ease(t, 0, 0.2)
    place(p, a, 1.48, 0.08, 1.23 * (1 - ease(t, 0.32, 0.55)), { duck: 0.34 * pulse(t, 0, 0.22, 0.54) })
    if (turn < 1) p.h = a.arrival + angle(facing - a.arrival) * turn
  }
  if (t < 0.61) reachDoor(p, car, exit, pulse(t, 0, 0.15, exit ? 0.6 : 0.54))
  else if (t > end - 0.26) reachDoor(p, car, !exit, pulse(t, end - 0.26, end + 0.03, finish))
  if (crossed(end)) s.signal(exit ? 'foot' : 'seat')
  if (t < finish) return
  s.signal('door')
  if (exit) {
    s.car = null
    p.h = car.h
    if (s.objective?.action === 'swap' && dist(p, s.objective) < 9)
      s.announce('Switch rides', 'Walk up to the marked coupe and press F')
  } else {
    if (driver) releaseDriver(s, a)
    s.car = car
    car.parked = true
    car.curb = false
    car.dir = car.h
    car.indicator = 0
    if (!car.owned) {
      car.owned = true
      s.announce('Car taken', 'Ready to drive', 'ignition', 2.4)
    } else s.signal('ignition')
  }
  interruptAccess(s)
  s.signal('camera')
}
