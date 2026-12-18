import {
  locate,
  ribbon,
  clampLane,
  onSpur,
  surface,
  stopAt,
  climate,
  logDrive,
  highwayTraffic,
} from './tour.js'
import { cabins, beginAccess, updateAccess, interruptAccess, respond } from './access.js'
import { holster, ledgerObjective, magazine, updateLedger, endLedger } from './ledger.js'
import { corner, transmission, resetDrive } from './drivetrain.js'
import { dent, repair } from './damage.js'
import {
  angle,
  approach,
  clamp,
  dist,
  heading,
  offset,
  ramps,
  rampLocal,
  roads,
  blocks,
  nodeAt,
  signalPhase,
  nearestRoad,
  nearestNode,
  route,
  rng,
  garageSites,
  drops,
  jobs,
  jobTarget,
  startPoint,
} from './streets.js'
import { specs, showroom, selectModel } from './fleet.js'
export { specs } from './fleet.js'
export const colors = [0xba1510, 0x13c6bb, 0xffba16, 0x4878fe, 0xeaeff5, 0x9a67ea, 0xf54b89, 0x202838]
const random = rng(556),
  pick = (a) => a[Math.floor(random() * a.length)]
export const defaultSave = () => ({
  money: 1250,
  job: 0,
  found: [],
  stunts: {},
  best: {},
  engine: 0,
  armor: 0,
  paint: 0,
  model: 0,
})
export function createCar(x, z, h, kind, color) {
  const car = {
    x,
    z,
    h,
    kind,
    color,
    y: 0.035,
    v: 0,
    dir: h,
    turn: 0,
    air: null,
    pitch: 0,

    door: 0,
    doorSide: -1,
    indicator: 0,
    wheelAngle: 0,
    shove: null,
    lean: 0,
    suspension: 0,
    braking: false,
    active: true,
    parked: true,
    wait: 0,
  }
  resetDrive(car)
  repair(car)
  return car
}
const isLand = (p) =>
  p.x >= -496 &&
  p.z >= -336 &&
  p.z <= 336 &&
  (p.x <= 16.4 ||
    (p.x <= 177 && p.z <= -144.2) ||
    (p.x <= 45 && p.z >= -144.2 && p.z <= 335) ||
    (p.x < 86 && Math.abs(p.z) < 8))
function resolve(p, r, solids) {
  let hit = false
  for (const b of solids) {
    if (Math.abs(b.x - p.x) > b.w + r || Math.abs(b.z - p.z) > b.d + r) continue
    const dx = p.x - clamp(p.x, b.x - b.w, b.x + b.w),
      dz = p.z - clamp(p.z, b.z - b.d, b.z + b.d)
    const d = Math.hypot(dx, dz)
    if (d >= r) continue
    if (d > 0.001) {
      p.x += (dx * (r - d)) / d
      p.z += (dz * (r - d)) / d
    } else if (b.w - Math.abs(b.x - p.x) < b.d - Math.abs(b.z - p.z))
      p.x = b.x + (b.w + r) * (p.x < b.x ? -1 : 1)
    else p.z = b.z + (b.d + r) * (p.z < b.z ? -1 : 1)
    hit = true
  }
  return hit
}
function resolveCar(c, solids) {
  let hit = null
  const reach = (cabins[c.kind]?.length ?? 2.31) - 1.06
  for (const d of [reach, -reach, 0]) {
    const p = offset(c, c.h, 0, d),
      { x, z } = p
    if (resolve(p, 1.06, solids)) {
      const depth = Math.hypot(p.x - x, p.z - z)
      if (depth > (hit?.depth || 0)) {
        const nx = (x - p.x) / depth,
          nz = (z - p.z) / depth
        hit = { x: p.x + 1.06 * nx, z: p.z + 1.06 * nz, nx, nz, depth }
      }
      c.x += p.x - x
      c.z += p.z - z
    }
  }
  return hit
}
// Secondary motion decays quickly as the tires regain grip. Keep it separate
// from cruise speed so parked cars can be knocked sideways and come to rest.
function slide(car, dt, solids) {
  const motion = car.shove
  const drag = Math.exp(-4.6 * dt)
  const step = (1 - drag) / 4.6
  const next = {
    x: car.x + motion.x * step,
    z: car.z + motion.z * step,
    h: angle(car.h + motion.spin * step),
    kind: car.kind,
  }
  if (!isLand(next) || resolveCar(next, solids)) {
    car.shove = null
    return
  }
  Object.assign(car, next)
  motion.x *= drag
  motion.z *= drag
  motion.spin *= drag
  if (Math.hypot(motion.x, motion.z) < 0.06) car.shove = null
}
function lane(p, h, w) {
  return offset(p, h, w, 0)
}
function updateTraffic(c, dt, s) {
  if (c.wait > 0) {
    c.wait -= dt
    return
  }
  // Reintroduce distant, gridlocked traffic on a clear road outside the camera range.
  if (c.stopped > 5 && dist(c, s.player) > 164) {
    const r = pick(roads)
    const a = random() < 0.5 ? r.a : r.b,
      b = a === r.a ? r.b : r.a,
      h = heading(a, b)
    const p = offset(a, h, c.lane, 40)
    if (dist(p, s.player) > 173 && !s.cars.some((o) => o.active && dist(p, o) < 9)) {
      Object.assign(c, p, { a, b, h, stopped: 0, v: c.cruise, next: null, indicator: 0 })
    }
  }
  const dir = heading(c.a, c.b)
  if (c.signalUntil < s.time) c.indicator = 0
  let target = lane(c.b, dir, c.lane)
  const ahead = (target.x - c.x) * Math.sin(dir) - (target.z - c.z) * Math.cos(dir)
  if (ahead < 25 && !c.next) {
    const choices = c.b.links.filter((n) => n !== c.a)
    const same = choices.find((n) => Math.abs(angle(heading(c.b, n) - dir)) < 0.1)
    c.next = same && random() < 0.77 ? same : pick(choices)
    const change = angle(heading(c.b, c.next) - dir)
    if (Math.abs(change) > 0.12) c.indicator = Math.sign(change)
  }
  if (c.indicator && ahead < 25) c.signalUntil = s.time + 1.15
  if (ahead < 3.1 || dist(c, target) < 3.6) {
    c.a = c.b
    c.b = c.next
    c.next = null
    target = lane(c.b, heading(c.a, c.b), c.lane)
  }
  const steering = angle(heading(c, target) - c.h)
  c.turn = approach(c.turn, clamp(steering * 1.6, -1, 1), 8, dt)
  c.h += clamp(steering, -dt * 1.95, dt * 1.95)
  // A driver already beyond the stop line clears the junction.
  const red =
    c.b.links.length >= 3 &&
    signalPhase(s.time, c.b.x !== c.a.x) !== -1 &&
    ahead > 12 &&
    ahead < 13.2 + c.v * 0.28
  let blocked = red
  for (const other of s.cars) {
    if (!other.active || other === c) continue
    const dx = other.x - c.x,
      dz = other.z - c.z
    if (Math.abs(dx) > 10 || Math.abs(dz) > 10) continue
    const along = dx * Math.sin(c.h) - dz * Math.cos(c.h)
    if (along > 0 && along < 4.9 + c.v * 0.35 && Math.abs(dx * Math.cos(c.h) + dz * Math.sin(c.h)) < 1.96) {
      blocked = true
      break
    }
  }
  for (const a of s.crossing) {
    if (Math.abs(c.x - a.x) < 5 && Math.abs(c.z - a.z) < 7 && Math.abs(angle(heading(c, a) - c.h)) < 0.68)
      blocked = true
  }
  if (!s.car && dist(c, s.hero) < 6 && Math.abs(angle(heading(c, s.hero) - c.h)) < 0.53) blocked = true
  c.stopped = blocked && !red ? (c.stopped || 0) + dt : 0
  if (c.stopped > 1.1 && dist(c, s.player) < 13 && !(s.nextHonk > s.time)) {
    s.nextHonk = s.time + 5
    s.signal('impatient')
  }
  if (!red && (c.stopped > 1.8 || c.yieldUntil > s.time) && dist(c, s.player) < 165 && ahead > 16) {
    // Merge into the other lane if a parked car blocks the route.
    const alternate = c.lane > 4 ? 2 : 6
    const gap = offset(c, c.h, alternate - c.lane, 2)
    if (!s.cars.some((o) => o !== c && o.active && dist(o, gap) < 5.2)) {
      c.indicator = Math.sign(alternate - c.lane)
      c.signalUntil = s.time + 1.6
      c.yieldUntil = 0
      c.lane = alternate
      c.stopped = 0
    }
  }
  const desired =
    ((c.indicator && ahead < 17) || Math.abs(steering) > 0.34 ? Math.min(6.6, c.cruise) : c.cruise) *
    (1 - 0.18 * s.rain)
  c.braking = blocked || c.v > desired + 1
  c.v = approach(c.v, blocked ? 0 : desired, blocked ? 9 : 2, dt)
  const previousRoll = c.lean
  c.lean = approach(previousRoll, c.turn * c.v * 0.0035, 7, dt)
  c.suspension = approach(c.suspension, blocked ? -0.004 * c.v : 0, 8, dt)
  c.x += Math.sin(c.h) * c.v * dt
  c.z -= Math.cos(c.h) * c.v * dt
}
function spawnTraffic(s) {
  const fleet = [0x962c2d, 0x214f59, 0xb6aea1, 0x41526c, 0xede8df, 0x61536a, 0x858787, 0x181f2b]
  const traffic = (a, b, laneWidth, frac, kind, color) => {
    const h = heading(a, b),
      p = offset(a, h, laneWidth, 80 * frac)
    if (s.cars.some((c) => dist(c, p) < 7)) return
    const c = createCar(p.x, p.z, h, kind, kind === 5 ? 0xffae13 : color)
    Object.assign(c, { a, b, lane: laneWidth, cruise: 8 + random() * 7, parked: false, v: 8 })
    s.cars.push(c)
  }
  const n = nodeAt
  traffic(n(0, 160), n(0, 80), 2, 0.65, 5, colors[4])
  traffic(n(0, 80), n(0, 160), 6, 0.35, 2, colors[3])
  traffic(n(0, 80), n(0, 160), 2, 0.08, 0, colors[2])
  for (let i = 0; i < 107; i++) {
    const r = pick(roads),
      rev = random() > 0.5
    if (r.x === 0 && r.z >= 40 && r.z <= 200) continue
    traffic(
      rev ? r.a : r.b,
      rev ? r.b : r.a,
      random() > 0.6 ? 6 : 2.1,
      random() * 0.8 + 0.1,
      pick([0, 1, 4, 2, 5, 6, 5, 1]),
      pick(fleet)
    )
  }
  for (let i = 0; i < 44; i++) {
    const r = pick(roads),
      s1 = random() > 0.5 ? 1 : -1,
      h = heading(r.a, r.b) + (s1 === 1 ? Math.PI : 0)
    const p = offset(r, h, 8.12, random() * 34 - 17)
    if (s.cars.some((c) => dist(c, p) < 8) || dist(p, s.car) < 56 || ramps.some((r) => dist(r, p) < 14))
      continue
    s.cars.push(createCar(p.x, p.z, h, [1, 2, 6, 4, 0][i % 5], pick(fleet)))
  }
  for (const [x, z, h, kind, color] of [
    [-8.14, 121, 0, 4, 7],
    [8.14, 64, 0, 2, 4],
    [8.14, 148, 0, 1, 6],
    [-74, 98, 0, 0, 2],
  ])
    s.cars.push(createCar(x, z, h, kind, fleet[color]))
  let model = 1
  for (const c of s.cars) {
    if (c === s.home || c.kind === 5 || c.kind === 3) continue
    if (model % 4 || c.parked) selectModel(c, showroom[1 + (model % 9)], model % 2 ? undefined : c.color)
    model++
  }
  // Occupied taxi ranks on the promenade and at downtown hotels.
  for (const [x, z] of [
    [8.14, 113],
    [8.14, -38],
    [-71.86, 198],
    [-231.86, -115],
    [-391.86, 45],
    [88.14, -198],
  ]) {
    if (s.cars.some((c) => dist(c, { x, z }) < 6)) continue
    const cab = createCar(x, z, 0, 5, 0xffb217)
    Object.assign(cab, { curb: true, parked: false })
    s.cars.push(cab)
  }
  for (let i = 0; i < 5; i++) {
    const c = createCar(0, 0, 0, 3, 0x1e283e)
    Object.assign(c, { police: true, active: false, parked: false })
    s.cars.push(c)
    s.patrol.push(c)
  }
}
function pedestrians() {
  const people = []
  function add(x, z, h, range) {
    people.push({
      x,
      z,
      h,
      path: h,
      speed: 0,
      pause: 0,
      center: { x, z },
      range,
      pace: 0.8 + random() * 0.85,
      cycle: random() * 6,
    })
  }
  for (let i = 0; i < 152; i++) {
    const b = pick(blocks),
      h = pick([0, Math.PI, Math.PI / 2, -Math.PI / 2]),
      p = lane(b, h, (random() > 0.5 ? 1 : -1) * 26.4)
    add(p.x, p.z, h, 17 + random() * 10)
  }
  for (let i = 0; i < 52; i++)
    add(pick([13.7, 17.1, -13.7]), random() * 444 - 132, random() > 0.5 ? Math.PI : 0, 19)
  for (let i = 0; i < 14; i++) {
    const z = 15 + i * 20
    add(15.65, z, Math.PI, 23)
    people.at(-1).pace = 2.9
    add(-12.9, z + 1, 0, 14)
  }
  // Pairs head across the zebra stripes during the protected phase.
  for (const z of [90.9, -69.1, 170.9, -149.1]) {
    for (const n of [0, 1]) {
      add(n ? 11.84 : -11.84, z + n * 0.62, n ? -Math.PI / 2 : Math.PI / 2, 25)
      const ped = people.at(-1)
      ped.cross = true
      ped.pace = n ? 2.02 : 2.16
    }
  }
  // Matching crossings away from Ocean Drive. Keep a local street origin,
  // so the same pedestrian phase works throughout the grid.
  for (const [x, z] of [
    [-80, 80],
    [-160, 160],
    [-400, 240],
    [-320, -160],
    [-160, -80],
    [-240, 0],
    [80, -240],
    [-400, -80],
  ]) {
    for (const side of [-1, 1]) {
      add(x + side * 11.84, z + 10.91 + side * 0.34, (-side * Math.PI) / 2, 25)
      Object.assign(people.at(-1), { cross: true, crossX: x, pace: 2.08 + side * 0.07 })
    }
  }
  // Short conversations by the newsstands and at the curb. Once a pair
  // finishes talking both return to walking their own side of the block.
  for (const [x, z] of [
    [14.4, 123],
    [-12.8, 112],
    [15.45, 46],
    [-92.3, 106],
    [-228, -46],
    [-388, 200],
    [12.65, -194],
    [-306, -200],
  ]) {
    const at = people.length
    add(x, z, Math.PI, 20)
    add(x + 0.36, z + 1.36, 0, 22)
    for (const i of [0, 1])
      Object.assign(people[at + i], { mate: at + 1 - i, chatUntil: 8 + (at % 7), look: at + i + 1 })
  }
  add(13.4, 114, Math.PI, 22)
  add(-13.6, 106, 0, 19)
  add(18.2, 126, 0, 23)
  return people
}
export class Game {
  constructor(solids, save = defaultSave(), signal = () => {}) {
    this.solids = solids
    this.save = save
    this.signal = signal
    this.bullets = []
    this.rivals = []
    this.ledger = null
    this.hero = {
      ...startPoint,
      fired: -20,
      ammo: magazine,
      reload: 0,
      armed: false,
      h: 0,
      jump: 0,
      vy: 0,
      cycle: 0,
      speed: 0,
      move: 0,
      hp: 100,
    }
    this.car = createCar(startPoint.x, startPoint.z, 0, 0, colors[save.paint])
    if (showroom.includes(save.model)) selectModel(this.car, save.model, colors[save.paint])
    this.car.owned = true
    this.car.personal = true
    this.home = this.car
    this.cars = [this.car]
    this.patrol = []
    spawnTraffic(this)
    this.access = null
    for (const [i, c] of this.cars.entries()) if (!c.parked) c.driver = { look: i + 1 }
    this.people = pedestrians()
    this.crossing = this.people.filter((a) => a.cross)
    this.time = 0
    this.day = 1
    this.night = false
    this.cinematic = false
    this.raining = false
    this.rain = 0
    this.step = 0
    this.timer = 0
    this.elapsed = 0
    this.cooldown = 0
    this.toastTime = 0
    this.heat = 0
    this.seen = 0
    this.busted = 0
    this.boost = 100
    this.running = true
    this.gps = null
    this.hit = 0
    this.collision = null
    this.route = []
    this.nextRoute = 0
    this.getaway = null
    this.resetTime = 0
    this.prepareJob()
    this.navigation()
  }
  get player() {
    return this.car || this.hero
  }
  get job() {
    return jobs[this.save.job % jobs.length]
  }
  get objective() {
    return ledgerObjective(this) || (this.running ? jobTarget(this.save.job, this.step) : null)
  }
  get target() {
    return this.gps || this.objective
  }
  get garage() {
    if (this.trip?.servicing && this.car) return stopAt(this.trip.place.d)
    return !this.access && this.car && garageSites.find((p) => dist(this.car, p) < 13)
  }
  get nearby() {
    if (this.access || this.car) return null
    let nearest = null,
      d = 4.5
    for (const c of this.cars)
      if (c.active && !c.police && c.kind < 18 && Math.abs(c.v) < 3.4 && dist(this.hero, c) < d) {
        d = dist(this.hero, c)
        nearest = c
      }
    return nearest
  }
  announce(title, sub = '', sound = 'note', duration = 3) {
    this.toast = { title, sub }
    this.toastTime = duration
    this.signal(sound)
  }
  store() {
    this.signal('save')
  }
  prepareJob() {
    if (this.getaway && this.getaway !== this.car) this.getaway.active = false
    this.step = 0
    this.timer = 0
    this.elapsed = 0
    this.nextRoute = 0
    this.getaway = null
    this.gps = null
  }
  spawnGetaway() {
    const p = this.objective
    if (p?.action !== 'swap') return
    if (this.getaway) {
      this.getaway.active = true
      return
    }
    for (const a of this.cars)
      if (a !== this.car && a.parked && !a.owned && dist(a, p) < 5) a.active = false
    const c = createCar(p.x, p.z, 0, 0, this.save.job % jobs.length === 2 ? colors[2] : colors[4])
    c.owned = true
    this.getaway = c
    this.cars.push(c)
  }
  toggleJob() {
    if (this.trip) {
      this.trip = null
      for (const c of this.roadCars || []) if (!c.parked) c.active = false
      this.car = this.home
      Object.assign(this.home, startPoint, { h: 0, dir: 0, v: 0, y: 0.015, pitch: 0, air: null })
      resetDrive(this.home)
      this.signal('camera')
      this.store()
    }
    if (this.ledger) {
      endLedger(this)
      return
    }
    this.running = !this.running
    if (!this.running) {
      this.prepareJob()
      this.announce('Free roam', 'J  /  Resume contracts')
    } else {
      this.gps = null
      this.announce(this.job.name, 'Contract started')
    }
    this.navigation()
  }
  setGPS(p) {
    if (this.timer > 0 && p) {
      this.announce('Sprint active', 'Finish the race or leave with J')
      return
    }
    this.gps = p
    this.navigation()
  }
  navigation() {
    this.route = this.target ? route(this.player, this.target) : []
    this.nextRoute = this.time + 0.32
  }
  greet() {
    if (this.access) return
    if (this.car) {
      for (const c of this.cars) {
        if (c === this.car || c.parked || c.curb || !c.active || c.police) continue
        const { forward, right } = rampLocal(this.car, c)
        if (
          forward > 3 &&
          forward < 19 &&
          Math.abs(right) < 2.4 &&
          Math.abs(angle(this.car.h - c.h)) < 0.48
        )
          c.yieldUntil = this.time + 2.1
      }
      this.signal('horn')
      for (const a of this.people)
        if (dist(a, this.car) < 12) {
          a.watch = null
          a.attention = this.time + 1.75
        }
      return
    }
    if (this.hero.armed) return
    this.hero.wave = this.time
    const near = this.people
      .filter((a) => dist(a, this.hero) < 9)
      .sort((a, b) => dist(a, this.hero) - dist(b, this.hero))[0]
    if (near) {
      near.watch = null
      near.chatUntil = 0
      near.talk = 0
      near.wave = this.time + 0.57
      near.attention = this.time + 4.1
    }
  }
  land(p) {
    if (isLand(p)) return true
    const q = this.trip && locate(p)
    return q && clampLane(q, 0.25) === q.r
  }
  interact() {
    if (this.resetTime) return
    if (this.access) return respond(this)
    const car = this.car || this.nearby
    if (!car) {
      this.announce('No car in reach', 'Approach a stopped car or press R to call yours')
      return
    }
    if (this.car && (Math.abs(car.v) > 6 || car.air || (car.y > 0.35 && !this.trip?.place))) {
      this.announce('Slow down', 'Exit below 22 km/h on level ground')
      return
    }
    if (car.hp <= 0) {
      this.announce('Wrecked', 'Press R for roadside assistance')
      return
    }
    if (this.hero.jump > 0.1 && !this.car) return
    beginAccess(this, car, (q) => this.land(q) && !resolve({ ...q }, 0.34, this.solids))
  }
  chooseCar(kind, color) {
    if (
      !showroom.includes(kind) ||
      (kind === 17 && !(this.save.kmMeters >= 3000)) ||
      this.access ||
      this.heat ||
      this.resetTime ||
      this.car !== this.home ||
      this.timer ||
      this.car.air ||
      Math.abs(this.car.v) > 0.8
    )
      return false
    const c = this.car
    const changed = kind !== c.kind
    if (changed) {
      resetDrive(c)
      // Keep health and deformation on the personal car through a model change.
      c.dir = c.h
      c.turn = c.v = c.suspension = c.lean = 0
    }
    selectModel(c, kind, color)
    this.save.model = kind
    this.save.paint = colors.indexOf(c.color)
    this.store()
    this.signal('camera')
    this.signal('ignition')
    return true
  }
  recover(free = false) {
    interruptAccess(this)
    holster(this.hero)
    const c = this.car || this.home
    const spot = this.trip && locate(this.player)
    if (spot) {
      const dir = this.trip.dir,
        q = ribbon(spot.d, dir * 2)
      const h = q.h + (dir < 0 ? Math.PI : 0)
      Object.assign(c, {
        x: q.x,
        z: q.z,
        h,
        dir: h,
        y: q.y + 0.02,
        v: 0,
        pitch: q.grade * dir,
        hp: Math.max(c.hp, 50),
        energy: Math.max(10, c.energy ?? 100),
      })
      resetDrive(c)
      this.car = c
      this.signal('camera')
      return
    }
    const n = nearestRoad(this.player)
    const dir = heading(n.r.a, n.r.b)
    const h = angle(dir - (Math.abs(angle(this.player.h - dir)) > Math.PI / 2 ? Math.PI : 0))
    const p = offset(n, h, 5.8, 0)
    Object.assign(c, p, {
      h,
      v: 0,
      dir: h,
      turn: 0,
      air: null,
      pitch: 0,
      y: 0.015,
      lean: 0,
      suspension: 0,
      hp: Math.max(c.hp, 50),
    })
    this.car = c
    resetDrive(c)
    this.hit = 0
    this.cooldown = 1
    if (!free) {
      this.announce('Roadside assist', specs[c.kind].name + ' returned to the road')
      this.signal('camera')
    }
    this.navigation()
  }
  wanted(n) {
    this.heat = clamp(this.heat + n, 1, 5)
    this.seen = 12 + this.heat * 2
    this.signal('alert')
  }
  fail(reason) {
    this.resetTime = 2.5
    this.message = reason
    this.signal('alert')
  }
  restart() {
    interruptAccess(this)
    this.save.money = Math.max(0, this.save.money - 150)
    this.store()
    this.heat = 0
    this.busted = 0
    this.seen = 0
    this.collision = null
    this.hero.hp = 100
    this.car = this.home
    holster(this.hero)
    this.hero.ammo = magazine
    if (this.ledger) endLedger(this)
    repair(this.car)
    resetDrive(this.car)
    Object.assign(this.home, startPoint, {
      v: 0,
      h: 0,
      turn: 0,
      air: null,
      pitch: 0,
      y: 0.015,
      dir: 0,
      lean: 0,
      suspension: 0,
    })
    for (const c of this.patrol) c.active = false
    this.prepareJob()
    this.signal('camera')
    this.announce('Back on Ocean Drive', 'Recovery fee  •  $150')
  }
  impact(speed, crime, contact, other) {
    if (this.cooldown > 0 || speed < 5) return
    this.cooldown = 0.38
    this.hit = clamp(speed / 75, 0.1, 0.55)
    this.signal('impact')
    if (this.car && speed > 10) {
      for (const a of this.people)
        if (dist(a, this.car) < 14) {
          a.panic = this.time + 2.45
          a.flee = { x: this.car.x, z: this.car.z }
          a.wave = -30
          a.attention = 0
        }
    }
    if (this.car) {
      const c = this.car
      const protection = 1 - this.save.armor * 0.21
      if (!contact) {
        const sign = c.v < 0 ? -1 : 1
        contact = { ...offset(c, c.h, 0, sign * 2.29), nx: sign * Math.sin(c.h), nz: -sign * Math.cos(c.h) }
      }
      this.collision = { ...contact, speed, color: c.color, time: this.time }
      dent(c, contact, 4 + (speed - 4) * protection)
      c.suspension = -Math.sign(c.v) * this.hit * 0.082
      c.hp = Math.max(0, c.hp - (speed - 4) * 0.89 * protection)
      if (other) {
        dent(other, { ...contact, nx: -contact.nx, nz: -contact.nz }, speed)
        other.hp = Math.max(1, other.hp - (speed - 4) * 0.89)
        const { nx, nz, x, z } = contact
        const impulse = Math.min(
          16,
          (speed * (other.kind === 2 ? 0.29 : 0.4) * (specs[c.kind].weight || 1)) /
            (specs[other.kind].weight || 1)
        )
        const lever = (x - other.x) * nz - (z - other.z) * nx
        other.hazards = this.time + 5
        other.shove = { x: nx * impulse, z: nz * impulse, spin: clamp(lever * impulse * 0.32, -3, 3) }
        c.dir = angle(c.dir + clamp(((x - c.x) * nz - (z - c.z) * nx) * speed * 0.005, -0.33, 0.33))
      }
      if (speed > 21) this.hero.hp = Math.max(0, this.hero.hp - (speed - 20) * 0.43)
      if (crime && speed > 9) this.wanted(1)
      if (this.car.hp <= 0 || this.hero.hp <= 0) this.fail('Wrecked')
    }
  }
  stunts(c, dt) {
    if (c.air) {
      const jump = c.air
      jump.vy -= dt * 16
      c.y += jump.vy * dt
      c.pitch = approach(c.pitch, Math.atan2(jump.vy, Math.abs(c.v) + 1) * 0.74, 4, dt)
      if (c.y < 0.06) {
        c.y = 0.025
        c.air = null
        c.pitchRate = -0.7
        this.signal('land')
        const meters = Math.round(dist(c, jump))
        if (meters >= 12) {
          const prev = this.save.stunts[jump.id] || 0
          this.save.stunts[jump.id] = Math.max(prev, meters)
          if (!prev) this.save.money += 350
          this.store()
          this.announce(
            'Stunt jump  /  ' + meters + ' m',
            prev
              ? 'Best  ' + this.save.stunts[jump.id] + ' m'
              : '+$350  •  ' + Object.keys(this.save.stunts).length + ' / ' + ramps.length + ' ramps',
            'cash'
          )
        }
      }
      return
    }
    for (const [id, r] of ramps.entries()) {
      if (dist(r, c) > 6) continue
      const { right, forward } = rampLocal(r, c)
      if (Math.abs(right) > 2.35 || forward < -5 || forward > 5) continue
      c.y = 0.04 + (forward + 5) * 0.233
      c.pitch = Math.cos(c.h - r.h) * 0.223
      if (forward > 4.1 && Math.cos(c.h - r.h) * c.v > 10) {
        c.air = { x: c.x, z: c.z, vy: Math.min(12, Math.abs(c.v) * 0.29), id }
      }
      return
    }
    c.pitch = approach(c.pitch, 0, 12, dt)
    c.y = approach(c.y, nearestRoad(c).d > 9.3 ? 0.105 : 0.015, 12, dt)
  }
  drive(dt, k) {
    const c = this.car,
      m = specs[c.kind],
      old = { x: c.x, z: c.z },
      v = Math.abs(c.v)
    const oldSpeed = c.v
    const turn = Number(!!k.right) - Number(!!k.left),
      gas = Number(!!k.up) - Number(!!k.down)
    c.turn = approach(c.turn, turn, (turn ? 5.9 : 9) / Math.sqrt(m.weight || 1), dt)
    c.reverseDelay = Math.max(0, c.reverseDelay - dt)
    if (!gas) c.reverseDelay = 0
    const braking = gas * c.v < 0 || c.reverseDelay > 0
    c.braking = k.brake || braking
    c.throttle = approach(c.throttle, gas && !c.braking ? 1 : 0, 12, dt)
    c.boosting = !!(k.fast && gas > 0 && c.v > 6 && this.boost > 0 && !k.brake)
    this.boost = clamp(this.boost + dt * (c.boosting ? -29 : k.fast ? 0 : 7.4), 0, 100)
    const condition = (1 - 0.44 * clamp(1 - c.hp / 61, 0, 1)) * (1 - 0.19 * c.axle)
    const speed = m.speed * (1 + this.save.engine * 0.085) * condition
    const boost = c.boosting ? 1.33 : 1
    transmission(c, dt, speed, gas)
    if (braking) {
      const force = (26 * (1 - 0.31 * this.rain)) / Math.sqrt(m.weight || 1)
      c.v = Math.sign(c.v) * Math.max(0, v - force * dt)
      if (!c.v && oldSpeed) c.reverseDelay = 0.19
    } else if (gas && !k.brake) {
      const launch =
        1 -
        this.rain * (m.drive === 'AWD' ? 0.06 : m.drive === 'FWD' ? 0.18 : 0.28) * clamp(1 - v / 27, 0, 1)
      const force =
        m.accel *
        launch *
        (c.shift > 0.07 ? 0.49 : 1) *
        condition *
        (1 + this.save.engine * 0.15) *
        (c.boosting ? 1.69 : 1) *
        Math.max(0.14, 1 - (v / (speed * boost)) ** 2)
      c.v += dt * gas * force
    } else c.v = Math.sign(c.v) * Math.max(0, v - dt * (2.15 + 0.062 * v))
    if (k.brake) c.v = Math.sign(c.v) * Math.max(0, Math.abs(c.v) - dt * 16.7 * (1 - 0.24 * this.rain))
    const tour = this.trip,
      road = tour && locate(c),
      type = onSpur(road) ? 'Gravel' : road ? surface(road.d) : 'Asphalt'
    const loose = type === 'Gravel' || type === 'Dirt'
    if (road) {
      c.v -= dt * 9.81 * Math.sin(road.grade) * Math.cos(c.dir - road.h)
      if ((!gas && v < 0.3) || (k.brake && v < 0.4)) c.v = 0
      if (type !== 'Asphalt') c.v *= Math.exp(-dt * (loose ? 0.19 : 0.059))
      if (c.energy === 0) c.v = clamp(c.v, -6, 9)
    }
    const sandy = c.x > 21 && c.z > -144 && Math.abs(c.z) > 8
    if (c.v > (sandy ? 17 : speed * boost)) c.v -= dt * (sandy ? 28 : 9)
    c.v = Math.max(-14, c.v)
    corner(c, dt, m.grip, this.rain, sandy || loose, k.brake, (c.v - oldSpeed) / dt)
    c.x += c.v * Math.sin(c.dir) * dt
    c.z -= c.v * Math.cos(c.dir) * dt
    const nearby = this.solids.filter((b) => Math.abs(c.x - b.x) < b.w + 4 && Math.abs(c.z - b.z) < b.d + 4)
    const barrier = resolveCar(c, nearby)
    const lane = tour && locate(c)
    if (lane && clampLane(lane, 1) !== lane.r && c.z < -335) {
      const at = ribbon(lane.d, clampLane(lane, 1.09))
      c.x = at.x
      c.z = at.z
      const delta = angle(c.dir - lane.h)
      const strike = Math.abs(Math.sin(delta) * c.v)
      if (strike > 4) this.impact(strike, false)
      c.v *= Math.max(0.42, Math.abs(Math.cos(delta)))
      c.h = c.dir = lane.h + (Math.cos(delta) < 0 ? Math.PI : 0)
    } else if (!isLand(c) && !lane) {
      Object.assign(c, old)
      this.impact(v, false)
      c.v *= -0.25
    } else if (barrier) {
      const closing = c.v * (Math.sin(c.dir) * barrier.nx - Math.cos(c.dir) * barrier.nz)
      this.impact(closing, false, barrier)
      if (closing > 0.47 * v) {
        c.v *= -0.24
        c.dir = c.h
      } else if (closing > 0) {
        c.v *= Math.exp(-dt * 2)
        c.dir = angle(
          c.dir - Math.sign(c.v) * (barrier.nx * Math.cos(c.dir) + barrier.nz * Math.sin(c.dir)) * 0.05
        )
      }
    }
    for (const other of this.cars) {
      if (other === c || !other.active || Math.abs(c.y - other.y) > 1.6 || dist(c, other) > 6.1) continue
      let contact = null
      for (const i of [-1, 0, 1].map((n) => n * (cabins[c.kind].length - 1.09)))
        for (const j of [-1, 0, 1].map((n) => n * (cabins[other.kind].length - 1.09))) {
          const p = offset(c, c.h, 0, i),
            q = offset(other, other.h, 0, j),
            d = dist(p, q)
          if (d >= 2.19 || d === 0) continue
          const push = (2.2 - d) / d
          c.x += (p.x - q.x) * push
          c.z += (p.z - q.z) * push
          if (!contact || d < contact.d) {
            contact = {
              x: (p.x + q.x) / 2,
              z: (p.z + q.z) / 2,
              nx: (q.x - p.x) / d,
              nz: (q.z - p.z) / d,
              d,
            }
          }
        }
      if (contact) {
        const normalSpeed = (speed, dir) =>
          speed * (Math.sin(dir) * contact.nx - Math.cos(dir) * contact.nz)
        const rel = normalSpeed(c.v, c.dir) - normalSpeed(other.v, other.h)
        this.impact(rel, !other.police, contact, other)
        if (rel > 0) {
          if (!other.parked && !other.police) {
            other.wait = 0.54
            other.v *= 0.42
          }
          c.v *= other.police ? 0.81 : 0.4
        }
        if ((!lane && !isLand(c)) || resolveCar(c, nearby)) Object.assign(c, old)
      }
    }
    if (lane) {
      c.y = lane.y + 0.017 + (type === 'Asphalt' ? 0 : 0.018 * Math.sin(4 * lane.d))
      c.pitch = lane.grade * Math.cos(c.h - lane.h)
    } else this.stunts(c, dt)
    if (tour) logDrive(this, Math.min(dist(old, c), Math.abs(oldSpeed) * dt + 0.01), dt)
  }
  walk(dt, k, view) {
    const p = this.hero,
      dx = Number(!!k.right) - Number(!!k.left),
      dz = Number(!!k.up) - Number(!!k.down)
    const moving = dx || dz
    const speed = moving ? (k.fast && !p.armed ? 6.1 : 1.8) : 0
    p.speed = approach(p.speed, speed, moving ? 8 : 16, dt)
    p.move = clamp(p.speed / 1.8, 0, 1)
    if (p.armed) p.h = view
    if (p.speed > 0.025) {
      const h = moving ? view + Math.atan2(dx, dz) : p.h
      if (!p.armed) p.h = angle(p.h + angle(h - p.h) * (1 - Math.exp(-15 * dt)))
      const next = offset(p, h, 0, p.speed * dt)
      resolve(next, 0.39, this.solids)
      for (const car of this.cars)
        if (car.active && dist(car, p) < 4 && Math.abs(car.v) < 1) {
          for (const d of [-1.27, 0, 1.27]) {
            const a = offset(car, car.h, 0, d),
              r = dist(next, a)
            if (r < 1.32 && r > 0.001) {
              next.x += ((next.x - a.x) * (1.32 - r)) / r
              next.z += ((next.z - a.z) * (1.32 - r)) / r
            }
          }
        }
      if (this.land(next)) {
        const phase = Math.floor(p.cycle / Math.PI)
        const travel = dist(p, next)
        p.cycle += (travel * (Math.PI * 2)) / Math.max(1.37, p.speed * 0.59)
        if (p.jump === 0 && phase !== Math.floor(p.cycle / Math.PI)) this.signal('foot')
        Object.assign(p, next)
      }
    }
    if (k.brake && p.jump === 0) p.vy = 5.3
    if (p.jump > 0 || p.vy > 0) p.vy -= dt * 14
    if (p.jump > 0 && p.jump + p.vy * dt <= 0) this.signal('land')
    p.jump = Math.max(0, p.jump + p.vy * dt)
  }
  chase(dt) {
    const p = this.player
    let near = Infinity
    for (let i = 0; i < this.patrol.length; i++) {
      const c = this.patrol[i]
      if (i >= this.heat) {
        c.active = false
        continue
      }
      if (!c.active) {
        repair(c)
        c.shove = null
        const a = nearestNode(p),
          b = a.links[i % a.links.length],
          h = heading(b, a)
        Object.assign(c, offset(b, h, 2 + Math.floor(i / 3) * 4, 10 + i * 4), {
          h,
          v: 12,
          active: true,
          nav: 0,
          path: [],
        })
      }
      const d = dist(c, p)
      near = Math.min(near, d)
      if (c.nav <= 0) {
        c.nav = 0.51
        c.path = route(c, p)
          .slice(1)
          .filter((q) => dist(q, c) > 5)
      }
      c.nav -= dt
      if (c.path.length && dist(c, c.path[0]) < 6) c.path.shift()
      const goal = d < 25 ? p : c.path[0] || p,
        delta = angle(heading(c, goal) - c.h)
      c.h = angle(c.h + clamp(delta, -dt * 2.47, dt * 2.47))
      const speed = d < 4 ? 0 : Math.abs(delta) > 1 ? 9 : Math.min(22 + this.heat * 3, d * 1.34)
      c.v = approach(c.v, speed, 2.55, dt)
      const q = offset(c, c.h, 0, c.v * dt)
      if (isLand(q)) Object.assign(c, q)
      if (resolveCar(c, this.solids)) c.nav = 0
    }
    if (!this.heat) return
    this.seen -= dt * (near > 36 ? 1 : near > 15 ? 0.46 : 0.13)
    if (this.seen <= 0) {
      this.heat = 0
      this.busted = 0
      this.announce('Patrol evaded', 'The streets are clear', 'cash')
    } else {
      this.busted = clamp(
        this.busted + (near < 6.5 && (!this.car || Math.abs(p.v) < 3) ? dt : -dt * 1.6),
        0,
        3.2
      )
      if (this.busted >= 3.2) this.fail('Busted')
    }
  }
  missions(dt) {
    const p = this.player
    for (let i = 0; i < drops.length; i++) {
      if (!this.save.found.includes(i) && dist(p, drops[i]) < 3.1) {
        this.save.found.push(i)
        this.save.money += 250
        this.store()
        this.announce('Stash  +$250', this.save.found.length + ' / ' + drops.length + ' found', 'cash')
      }
    }
    if (this.gps && dist(p, this.gps) < (drops.includes(this.gps) ? 3.1 : 7)) {
      if (!drops.includes(this.gps)) this.announce('Waypoint reached')
      this.gps = null
      this.nextRoute = 0
    }
    if (this.ledger) return
    const target = this.objective
    if (!target || this.gps) return
    if (this.timer > 0) {
      this.elapsed += dt
      this.timer -= dt
      if (this.timer <= 0) {
        this.prepareJob()
        this.announce('Time up', 'Return to the start to retry', 'alert')
        return
      }
    }
    if (this.access) return
    if (dist(p, target) > (target.action === 'walk' ? 3.8 : 9.3)) return
    if (target.action === 'walk' ? this.car : !this.car) return
    if (target.action === 'swap' && this.car !== this.getaway) return
    if (target.action === 'escape' && this.heat) return
    if (target.action === 'swap') this.wanted(this.save.job % jobs.length === 2 ? 2 : 3)
    if (this.step === this.job.steps.length - 1) {
      const j = this.job
      this.save.money += j.fee
      if (j.time) this.save.best[j.name] = Math.min(this.save.best[j.name] || Infinity, this.elapsed)
      this.save.job++
      this.prepareJob()
      this.store()
      const done = this.save.job % jobs.length === 0
      this.announce(
        done ? 'City cleared' : 'Contract complete',
        '+$' + j.fee.toLocaleString() + (j.time ? '  •  ' + this.elapsedResult(j) : '  •  ' + j.name),
        'cash',
        4
      )
      if (done) this.running = false
    } else {
      this.step++
      this.nextRoute = 0
      this.spawnGetaway()
      if (this.job.time && this.step === 1) this.timer = this.job.time
      if (this.job.time) {
        this.signal('note')
        if (this.step === 1) this.announce('Go!', 'Beat the clock')
      } else this.announce(this.objective.text, this.heat ? 'Patrol in pursuit' : this.job.name)
    }
  }
  elapsedResult(j) {
    return 'Best ' + this.save.best[j.name].toFixed(1) + 's'
  }
  purchase(type, value) {
    if (!this.garage || this.heat || !this.car) return
    const s = this.save,
      car = this.car
    const price = { paint: 150, fix: 200, engine: 600 + s.engine * 450, armor: 500 + s.armor * 450 }[type]
    if ((s[type] >= 3 && type !== 'paint') || (type === 'fix' && car.hp === 100 && this.hero.hp === 100))
      return
    if (s.money < price) {
      this.announce('Need more cash', 'Complete a contract or find a stash')
      return false
    }
    s.money -= price
    if (type === 'fix') {
      repair(car)
      this.hero.hp = 100
    }
    if (type === 'paint') {
      car.color = colors[value]
      s.paint = value
      this.home.color = car.color
    }
    if (['engine', 'armor'].includes(type)) s[type]++
    this.store()
    this.signal('cash')
    return true
  }
  tick(dt, k, view) {
    this.toastTime -= dt
    this.cooldown -= dt
    this.hit = Math.max(0, this.hit - dt)
    if (this.resetTime > 0) {
      this.resetTime = Math.max(0, this.resetTime - dt)
      if (!this.resetTime) this.restart()
      return
    }
    this.time += dt
    if (this.trip) climate(this, dt)
    else {
      this.day = approach(this.day, this.night ? 0 : 1, 1.5, dt)
      this.rain = approach(this.rain, this.raining ? 1 : 0, 1.8, dt)
    }
    if (this.access) updateAccess(this, dt)
    else if (this.car) this.drive(dt, k)
    else this.walk(dt, k, view)
    if (this.trip) highwayTraffic(this, dt, createCar)
    for (const c of this.cars) {
      if (!c.active) continue
      if (c.shove) slide(c, dt, this.solids)
      if (!c.roadAI && !c.police && !c.parked && !c.curb && c !== this.access?.car)
        updateTraffic(c, dt, this)
    }
    updateLedger(this, dt)
    for (const a of this.people) {
      const distance = dist(this.player, a)
      if (a.escapePath?.length && a.panic > this.time) {
        const q = offset(a, heading(a, a.escapePath[0]), 0, 4.2 * dt)
        resolve(q, 0.32, this.solids)
        a.h = angle(a.h + angle(heading(a, a.escapePath[0]) - a.h) * (1 - Math.exp(-dt * 10)))
        a.speed = 4.2
        if (dist(q, a.escapePath[0]) < 0.46) a.escapePath.shift()
        a.cycle += dt * 10.4
        Object.assign(a, q)
        continue
      }
      a.escapePath = null
      const panic = a.panic > this.time
      const threat = panic ? a.flee : this.player
      const running = panic || (this.car && Math.abs(this.car.v) > 6 && distance < 8)
      if (running) {
        a.pause = 0
        a.talk = a.chatUntil = 0
        a.wave = -30
        if (Math.cos(heading(a, threat) - a.path) > 0) a.path = angle(a.path + Math.PI)
      }
      a.pause -= dt
      const companion = this.people[a.mate]
      const chatting =
        !running &&
        companion?.chatUntil > this.time &&
        a.chatUntil > this.time &&
        distance > 1.6 &&
        this.rain < 0.55
      if (chatting && Math.floor(this.time / 1.55) % 2 === a.mate % 2) a.talk = this.time + 0.18
      const watching = !running && (chatting || distance < 1.55 || this.time < a.attention)
      const crossX = a.crossX || 0
      if (a.cross && !running && Math.abs(a.x - crossX) >= 11.75) {
        const towardsEast = a.x < crossX
        a.path = towardsEast ? Math.PI / 2 : -Math.PI / 2
        if (this.time % 26 < 12.4 || this.time % 26 > 13.38) {
          a.pause = 0.05
          a.speed = 0
        }
      }
      const stop = a.pause > 0 || watching
      a.speed = approach(a.speed, stop ? 0 : running ? 4.5 : a.pace * (1 + 0.32 * this.rain), 8, dt)
      const stride = a.speed * dt
      const q = offset(a, a.path, 0, stride)
      if (distance < 15) {
        // Step aside when someone approaches along the same pavement.
        const right = Math.cos(a.path),
          forward = Math.sin(a.path)
        const drift = (a.center.x - q.x) * right + (a.center.z - q.z) * forward
        let sidestep = clamp(drift, -0.62, 0.62)
        for (const b of this.people) {
          if (b === a || Math.abs(a.x - b.x) > 2 || Math.abs(a.z - b.z) > 2) continue
          const dx = b.x - q.x,
            dz = b.z - q.z
          const along = dx * forward - dz * right,
            lateral = dx * right + dz * forward
          if (along > 0 && along < 1.7 && Math.abs(lateral) < 0.78) {
            sidestep = lateral > 0.04 ? -1 : 1
            break
          }
        }
        if (chatting) sidestep = 0
        if (running)
          sidestep =
            (panic ? 0.56 : 2.65) * Math.sign((a.x - threat.x) * right + (a.z - threat.z) * forward)
        q.x += sidestep * dt * right
        q.z += sidestep * dt * forward
        if (!this.car && distance < 0.74 && distance > 0.001) {
          const push = Math.min(0.74 - distance, 2.1 * dt)
          q.x += (push * (a.x - this.hero.x)) / distance
          q.z += (push * (a.z - this.hero.z)) / distance
        }
        resolve(q, 0.31, this.solids)
      }
      if (dist(q, a.center) > a.range && dist(q, a.center) > dist(a, a.center)) {
        a.path = angle(a.path + Math.PI)
        a.pause = 1.1 + a.pace
      } else Object.assign(a, q)
      const goal = chatting
        ? heading(a, companion)
        : watching
          ? heading(a, a.watch && a.attention > this.time ? a.watch : this.player)
          : a.path
      a.h = angle(a.h + angle(goal - a.h) * (1 - Math.exp(-6 * dt)))
      a.cycle += (stride * 2 * Math.PI) / Math.max(1.37, a.speed * 0.59)
    }
    this.chase(dt)
    for (const c of this.cars)
      if (c.active && c.v && c.wait <= 0) {
        const { base = c.kind, sy = 1 } = specs[c.kind]
        const radius = (base === 1 || c.police ? 0.334 : 0.35) * sy
        c.wheelAngle = angle(c.wheelAngle - (c.v * dt) / radius)
      }
    if (!this.resetTime) this.missions(dt)
    if (this.time >= this.nextRoute) this.navigation()
  }
}
