import { clamp, angle, heading, offset, dist, approach } from './streets.js'
import { specs } from './fleet.js'
import { resetDrive } from './drivetrain.js'

export const length = 11600
const smooth = (t) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(t, 0, 1))
function point(d) {
  const u = Math.min(d, length - d),
    t = (d - 5400) / 800
  const amp = smooth((u - 190) / 480) * (1 - smooth((u - 4850) / 550))
  const side = d < 5800 ? 1 : -1
  const snow = smooth((u - 3200) / 1350)
  let x =
    -240 +
    side * (240 + amp * (98 + 64 * Math.sin(u / 159) + 26 * Math.sin(u / 76) + 12 * Math.sin(u / 46)))
  let z = -329.3 - u
  if (t >= 0 && t <= 1) {
    x = -240 + 240 * Math.cos(t * Math.PI)
    z = -5729.3 - 254 * Math.sin(t * Math.PI)
  }
  const base =
    0.014 +
    32 * smooth((u - 320) / 540) +
    71 * snow +
    amp * (15 * Math.sin(u / 275) + 5 * Math.cos(u / 103))
  const shore = smooth((d - 7080) / 1120) * (1 - smooth((d - 9240) / 520))
  const y = base * (1 - shore) + 4 * shore
  return { x, y, z, d }
}
export const path = []
for (let i = 0; i <= length; i += 5) path.push(point(i))
const cell = (x, z) => Math.floor(x / 60) + 1000 * Math.floor(z / 60),
  grid = new Map()
for (let i = 0; i < path.length; i++) {
  const a = path[i],
    b = path[Math.min(i + 1, path.length - 1)],
    p = path[Math.max(0, i - 1)]
  a.h = heading(p, b)
  a.grade = Math.atan2(b.y - p.y, dist(p, b))
  if (i === path.length - 1) break
  a.span = dist(a, b)
  for (let x = -1; x <= 1; x++)
    for (let z = -1; z <= 1; z++) {
      const k = cell(a.x + x * 60, a.z + z * 60)
      if (!grid.has(k)) grid.set(k, [])
      grid.get(k).push(i)
    }
}
export function ribbon(d, r = 0) {
  d = clamp(d, 0, length)
  const i = Math.min(Math.floor(d / 5), path.length - 2),
    a = path[i],
    b = path[i + 1],
    t = d / 5 - i
  const h = a.h + angle(b.h - a.h) * t
  const q = offset({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }, h, r, 0)
  return { ...q, h, y: a.y + (b.y - a.y) * t, grade: a.grade + (b.grade - a.grade) * t, d, r, span: a.span }
}
export function locate(p) {
  if (p.z > -329.29) return null
  let best = 1800,
    result
  for (const i of grid.get(cell(p.x, p.z)) || []) {
    const a = path[i],
      b = path[i + 1],
      dx = b.x - a.x,
      dz = b.z - a.z
    const t = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (a.span * a.span), 0, 1)
    const x = p.x - a.x - dx * t,
      z = p.z - a.z - dz * t,
      dd = x * x + z * z
    if (dd < best) {
      best = dd
      result = {
        d: a.d + t * 5,
        r: (z * dx - x * dz) / a.span,
        h: a.h,
        grade: a.grade,
        y: a.y + t * (b.y - a.y),
      }
    }
  }
  return result || null
}
export const stops = [
  [155, 'Tea House • Fuel + EV'],
  [1560, 'Shan Valley Lookout'],
  [2950, 'Pine Lodge • Garage'],
  [4700, 'Cloud Pass Lookout'],
  [6060, 'Glacier Inn • Fuel + EV'],
  [7310, 'Ochre Canyon Lookout'],
  [8690, 'Lagoon Café • Fuel + EV'],
  [10000, 'Harbor Garage'],
  [11420, 'West Toll • Fuel + EV'],
].map(([d, name]) => ({ d, name, service: /Fuel|Garage/.test(name) }))
export const stopAt = (d) => stops.find((a) => Math.abs(a.d - d) < 32)
export const bridge = (d) => (d >= 520 && d < 830) || (d >= 9340 && d < 9720)
export const tunnel = (d) => (d >= 2060 && d < 2320) || (d >= 4080 && d < 4250)
export const surface = (d) =>
  d > 3120 && d < 3450
    ? 'Gravel'
    : d > 7660 && d < 7960
      ? 'Dirt'
      : d > 10500 && d < 10850
        ? 'Broken asphalt'
        : d > 1750 && d < 2030
          ? 'Rough asphalt'
          : 'Asphalt'
export const region = (d) =>
  d < 480
    ? 'Ocean Express'
    : d < 840
      ? 'Sky River Bridge'
      : d < 2480
        ? 'Shan Highlands'
        : d < 3940
          ? 'Cedar Forest'
          : d < 6730
            ? 'Cloud Pass'
            : d < 8160
              ? 'Ochre Canyon'
              : d < 9300
                ? 'Lagoon Beach'
                : d < 9740
                  ? 'Strait Bridge'
                  : d < 10500
                    ? 'Container Port'
                    : 'West Highway'
export const width = (d) => (stopAt(d) ? 15 : 9)
// The canyon shortcut branches off the outer lane then rejoins the
// highway. Use the same corridor for steering limits, paving and radar.
export function spur(d) {
  if (d < 6720 || d > 7790) return 0
  return (
    5 +
    25 * smooth((d - 6720) / 210) * smooth((7790 - d) / 210) +
    2 * Math.sin(((d - 6720) * Math.PI) / 107)
  )
}
export function clampLane(q, margin) {
  const main = width(q.d) - margin
  const outer = spur(q.d)
  const a = clamp(q.r, -main, main)
  if (!outer) return a
  const b = clamp(q.r, outer - 4.5 + margin, outer + 4.5 - margin)
  return Math.abs(a - q.r) < Math.abs(b - q.r) ? a : b
}
export const onSpur = (q) => q && spur(q.d) > 0 && q.r > width(q.d)

export const weatherNames = [
  'Dynamic',
  'Clear',
  'Overcast',
  'Drizzle',
  'Downpour',
  'Thunderstorm',
  'Fog',
  'Snow',
]
export function depart(s, opts) {
  if (
    !specs[opts.kind] ||
    (opts.kind === 17 && !(s.save.kmMeters >= 3000)) ||
    s.access ||
    s.timer ||
    s.ledger ||
    s.resetTime
  )
    return false
  const { kind, d, dir } = opts
  s.toastTime = 0
  s.running = false
  s.gps = null
  s.prepareJob()
  s.hero.armed = false
  s.car = s.home
  const c = s.home,
    q = ribbon(d, opts.spur ? spur(d) : dir * 2)
  c.v = 0
  c.air = null
  s.chooseCar(kind, c.kind === kind ? c.color : specs[kind].paint)
  resetDrive(c)
  Object.assign(c, {
    x: q.x,
    z: q.z,
    y: q.y + 0.02,
    h: q.h + (dir < 0 ? Math.PI : 0),
    v: 0,
    air: null,
    turn: 0,
    pitch: q.grade * dir,
    lean: 0,
    suspension: 0,
  })
  if (d === 0) {
    const city = [-253, -273, -290, -305].find(
      (z) => !s.cars.some((o) => o !== c && o.active && Math.hypot(2 - o.x, z - o.z) < 7)
    )
    if (city) c.z = city
  }
  for (const car of s.roadCars || []) if (!car.parked) car.active = false
  c.dir = c.h
  s.trip = {
    ...opts,
    meters: 0,
    seconds: 0,
    clock: opts.hour,
    place: locate(c),
    dir,
    weather: opts.weather,
    clean: 0,
    visits: 0,
    fastest: 0,
  }
  s.save.kmMeters ??= 0
  s.save.discoveries ??= []
  s.store()
  s.signal('camera')
  s.navigation()
  return true
}
export function climate(s, dt) {
  const t = s.trip
  t.seconds += dt
  t.clock = (t.clock + dt / 75) % 24
  t.place = locate(s.player)
  const d = t.place?.d || 0
  const alpine = d > 4250 && d < 6600
  const w = t.weather || [1, 2, 3, 4, 5, 2, 6, 1][Math.floor(t.seconds / 57) % 8]
  t.sky = w === 7 && !alpine ? 2 : alpine && [3, 4, 5].includes(w) ? 7 : w
  t.cover = tunnel(d)
  const rain = [0, 0, 0, 0.34, 0.88, 1, 0, 0.52][t.sky]
  s.raining = rain > 0
  s.rain = approach(s.rain, rain, 1.13, dt)
  s.day = clamp((Math.cos(((t.clock - 12) * Math.PI) / 12) + 0.3) * 2, 0, 1)
  s.night = s.day < 0.35
  t.flash = t.sky === 5 && t.seconds % 13 < 0.18
  if (t.flash && !t.flashed) s.signal('thunder')
  t.flashed = t.flash
}
export function logDrive(s, meters, dt) {
  const t = s.trip,
    c = s.car,
    q = locate(c)
  t.place = q
  t.fastest = Math.max(t.fastest, Math.round(Math.abs(c.v) * 3.6))
  const prev = s.save.kmMeters
  t.meters += meters
  s.save.kmMeters += meters
  t.clean = s.hit ? 0 : t.clean + meters
  const model = specs[c.kind],
    a = c.ride
  if (a && (model.kWh || t.mood === 6)) {
    // Wheel work in joules, with estimated accessory and conversion losses.
    const work = meters * a.mass * a.drive
    const battery = model.kWh
    const regen =
      battery && !c.boosting && !a.drive
        ? Math.min(138000 * dt, meters * a.mass * (c.braking ? a.brake : 1.32)) * 0.73
        : 0
    const capacity = battery || (c.kind === 21 ? 40 : 65) * 8.9
    const used = work / (battery ? 0.93 : 0.29) + dt * (battery ? 820 : c.rpm > 250 ? 5600 : 0) - regen
    c.energy = clamp((c.energy ?? 100) - used / (36000 * capacity), 0, 100)
  } else c.energy = Math.max(0, (c.energy ?? 100) - meters * (0.0025 + 0.001 * c.throttle))
  if (Math.floor(prev / 1000) !== Math.floor(s.save.kmMeters / 1000)) {
    s.save.money += 125
    s.store()
    s.announce(
      'Tour • ' + Math.floor(s.save.kmMeters / 1000) + ' km',
      prev < 3000 && s.save.kmMeters >= 3000 ? 'Summit Touring unlocked' : 'Distance reward  +$125',
      'cash'
    )
  } else if (Math.floor(prev / 250) !== Math.floor(s.save.kmMeters / 250)) s.store()
  if (t.challenge && t.clean >= 2000) {
    t.challenge = false
    s.save.money += 400
    s.store()
    s.announce('Clean drive', '2 km without damage  +$400', 'cash')
  }
  if (!q) {
    t.servicing = false
    return
  }
  if (Math.abs(c.v) > 1) t.dir = Math.sign(Math.cos(c.dir - q.h) * c.v) || 1
  const stop = stopAt(q.d)
  if (stop && !s.save.discoveries.includes(stop.d)) {
    s.save.discoveries.push(stop.d)
    s.save.money += 75
    s.store()
    s.announce(stop.name, 'Discovery  +$75', 'cash')
  }
  if (stop?.service && Math.abs(q.r) > 8 && Math.abs(c.v) < 0.6) {
    if (!t.servicing) {
      t.visits++
      t.servicing = true
    }
    c.energy = Math.min(100, c.energy + dt * 22)
  } else t.servicing = false
}
export function highwayTraffic(s, dt, create) {
  const t = s.trip,
    q = t.place
  const count = [0, 8, 16, 24][t.density]
  const pool = (s.roadCars ??= [])
  while (pool.length < count) {
    const i = pool.length,
      kind = [9, 14, 18, 16, 8, 19, 10, 15, 12, 17][i % 10]
    const c = create(0, 0, 0, kind, specs[kind].paint)
    Object.assign(c, {
      active: false,
      parked: false,
      roadAI: true,
      driver: { look: i + 41 },
      sign: i % 2 ? -1 : 1,
      cruise: kind >= 18 ? 14 : 19 + (i % 7),
      lane: 6,
    })
    pool.push(c)
    s.cars.push(c)
  }
  for (const [i, c] of pool.entries()) {
    if (c === s.access?.car || c.parked) continue
    if (i >= count || !q) {
      c.active = false
      continue
    }
    if (!c.active || Math.abs(c.at - q.d) > 360) {
      const direction = q.d < 360 ? 1 : q.d > length - 360 ? -1 : i % 4 < 2 ? 1 : -1
      const d = q.d + (c.active ? t.dir * (280 + ((i * 29) % 76)) : direction * (42 + (i * 295) / count))
      c.active = false
      if (
        d < 10 ||
        d > length - 10 ||
        pool.some((o) => o.active && o.sign === c.sign && Math.abs(o.at - d) < 22)
      )
        continue
      c.at = d
      c.active = true
      c.passing = 0
      c.v = c.cruise
      c.side = 6
      c.lane = 6
    }
    const bend = Math.abs(angle(ribbon(c.at + c.sign * 36).h - ribbon(c.at).h))
    let target = (c.cruise * (1 - s.rain * 0.23)) / (1 + bend * 1.7)
    const ahead = (o) => (o.at - c.at) * c.sign
    const slow = pool.find(
      (o) =>
        o !== c &&
        o.active &&
        !o.parked &&
        o.sign === c.sign &&
        Math.abs(o.side - c.side) < 2.4 &&
        ahead(o) > 0 &&
        ahead(o) < 10 + c.v * 1.5
    )
    const lead = (q.d - c.at) * c.sign
    const blocked = lead > 0 && lead < 10 + c.v * 1.5 && Math.abs(q.r * c.sign - c.side) < 2.5
    if ((slow || blocked || c.yieldUntil > s.time) && c.lane === 6 && c.kind < 18 && bend < 0.21)
      c.passing = s.time + 5
    const want = c.passing > s.time ? 2 : 6
    if (
      want !== c.lane &&
      !(Math.abs(lead) < 24 && Math.abs(q.r * c.sign - want) < 2.5) &&
      !pool.some(
        (o) => o !== c && o.active && o.sign === c.sign && Math.abs(o.at - c.at) < 32 && o.lane === want
      )
    ) {
      c.lane = want
      c.yieldUntil = 0
    }
    if (blocked || slow) target = Math.min(target, Math.max(0, ((blocked ? lead : ahead(slow)) - 8) * 0.75))
    c.braking = target < c.v - 1
    c.v += clamp(target - c.v, -10 * dt, 2.7 * dt)
    c.indicator = Math.abs(c.side - c.lane) > 0.1 ? Math.sign(c.lane - c.side) : 0
    c.side = approach(c.side, c.lane, 1.55, dt)
    c.at += (c.sign * c.v * dt * 5) / ribbon(c.at).span
    if (c.at < 2 || c.at > length - 2) {
      c.active = false
      continue
    }
    const pos = ribbon(c.at, c.side * c.sign)
    Object.assign(c, {
      x: pos.x,
      z: pos.z,
      y: pos.y + 0.016,
      h: pos.h + (c.sign < 0 ? Math.PI : 0),
      pitch: pos.grade * c.sign,
    })
  }
}
