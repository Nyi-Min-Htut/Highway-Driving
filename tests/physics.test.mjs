import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, createCar } from '../src/sim.js'
import { showroom, specs } from '../src/fleet.js'
import { contacts } from '../src/contact.js'
import { attempt } from '../src/melee.js'
import { depart, ribbon, climate } from '../src/tour.js'
function setup(kind, d = 0, mood = 7) {
  const s = new Game([])
  s.cars = [s.home]
  s.people = s.crossing = []
  s.save.kmMeters = 5000
  assert.ok(depart(s, { kind, d, dir: 1, mood, density: 0, weather: 1, hour: 9 }))
  return s
}
function run(s, n, k = {}) {
  for (let i = 0; i < n; i++) s.tick(0.01, k, 0)
}
test('Each collection model accelerates, steers, carries its weight and brakes', () => {
  for (const id of showroom) {
    const s = setup(id),
      c = s.car
    run(s, 200, { up: true })
    assert.ok(c.v > 3, specs[id].name)
    run(s, 15, { right: true })
    assert.ok(c.yaw > 0 && c.ride.wheels[1].steer > c.ride.wheels[0].steer)
    for (let i = 0; i < 400 && c.v > 0; i++) run(s, 1, { down: true })
    assert.equal(c.v, 0)
    run(s, 180)
    const w = c.ride.wheels
    assert.ok(w.every((t) => Number.isFinite(t.spin) && t.contact && Math.abs(t.velocity) < 0.01))
    assert.ok(Math.abs(w.reduce((n, t) => n + t.load, 0) / c.ride.mass - 9.81) < 0.04)
  }
})
test('The left front drops into a pothole independently, then settles', () => {
  const c = createCar(0, 0, 0, 12, 0),
    m = specs[12]
  c.v = 12
  const sample = (d) => contacts(c, { h: 0, d, r: 1.23 + m.width * 0.421 }, 0.01, 0, 0, false, false, false)
  const a = sample(1830 - m.wheelbase / 2)
  assert.ok(!a.wheels[0].contact && a.wheels[1].contact)
  for (let i = 0; i < 6; i++) sample(1830 - m.wheelbase / 2)
  assert.ok(a.wheels[0].y < a.wheels[1].y - 0.02)
  for (let i = 0; i < 250; i++) sample(1300)
  assert.ok(Math.abs(a.heave) < 0.002 && Math.abs(a.roll) < 0.002)
})
test('Rain and pooled water reduce braking force, gravel changes tire response', () => {
  const sample = (d, rain) => {
    const c = createCar(0, 0, 0, 12, 0)
    c.v = 28
    return contacts(c, { d, h: 0, r: 2 }, 0.01, rain, 0, true, false, false)
  }
  assert.ok(sample(1500, 0).brake > sample(1500, 1).brake)
  const wet = sample(1520, 1)
  assert.ok(wet.wheels.every((w) => w.water && w.abs))
  assert.ok(wet.brake < sample(1500, 1).brake)
  assert.ok(sample(3150, 0).wheels.every((w) => w.type === 'Gravel'))
})
test('Reference variants have different cruise, transmission and suspension behavior', () => {
  const times = {}
  for (const [id, kg, base] of [
    [12, 1560, 2.665],
    [13, 1753, 2.776],
    [20, 2370, 3.09],
    [21, 1010, 2.5],
    [16, 2405, 3],
    [22, 1550, 2.62],
  ]) {
    const s = setup(id),
      c = s.car
    let n = 0
    while (c.v < 27.778 && n++ < 1600) run(s, 1, { up: true })
    times[id] = n
    assert.equal(c.ride.mass, kg)
    assert.equal(c.ride.base, base)
    assert.ok(n < 1600, specs[id].name)
    if ([16, 20, 21].includes(id)) assert.equal(c.gear, 1)
    if (id === 16) {
      const start = c.energy
      run(s, 40)
      assert.ok(c.energy > start && c.energy <= 100)
    }
  }
  assert.ok(
    times[22] < times[13] && times[13] < times[12] && times[12] < times[20] && times[20] < times[21]
  )
})
test('Simulation waits for R34 shifts and holds back boost', () => {
  const s = setup(12, 0, 6),
    c = s.car
  run(s, 450, { up: true, fast: true })
  assert.equal(c.gear, 1)
  assert.ok(c.pressure > 0.85 && !c.boosting)
  c.requestGear = 1
  run(s, 1, { up: true })
  assert.equal(c.gear, 2)
  assert.ok(c.shift > 0)
  run(s, 70)
  assert.ok(c.pressure < 0.08)
})
test('Night tunnel and all climate presets', () => {
  const s = setup(13, 2120)
  for (let i = 1; i <= 7; i++) {
    Object.assign(s.car, ribbon(i === 7 ? 4600 : 2120, 2))
    s.trip.weather = i
    s.trip.clock = 22
    climate(s, 1)
    assert.equal(s.trip.sky, i)
    assert.ok(s.night)
    assert.equal(s.trip.cover, i !== 7)
  }
})
test('Melee resolves only during contact, allows defense and releases on disengagement', () => {
  for (const defense of ['dodge', 'block', null]) {
    const s = new Game([])
    s.car = null
    s.cars = s.crossing = []
    const p = s.hero,
      a = s.people[0]
    s.people = [a]
    Object.assign(p, { x: -80, z: 0, h: 0 })
    Object.assign(a, { x: -80, z: -1.05, h: Math.PI })
    attempt(s, 'punch')
    run(s, 12)
    assert.equal(a.health, undefined)
    run(s, 65)
    assert.equal(a.health, 71)
    assert.ok(a.z < -1.05)
    if (defense) attempt(s, defense)
    run(s, 35)
    assert.equal(p.hp, defense ? 100 : 92)
    assert.ok(p.stamina < 100)
    p.x -= 5
    run(s, 2)
    assert.ok(!s.fight && !p.pose && !a.pose)
  }
})

test('a short handbrake turn breaks traction and countersteering recovers it', () => {
  for (const id of showroom) {
    const s = setup(id)
    const c = s.car
    c.v = 18
    run(s, 42, { right: true, brake: true })
    assert.ok(c.slip > 4 && c.v > 12 && c.turn > 0.9, specs[id].name)
    run(s, 12, { left: true, up: true })
    assert.ok(c.turn < 0, specs[id].name)
    run(s, 62)
    assert.ok(c.slip < 1 && Math.abs(c.turn) < 0.01, specs[id].name)
  }
})

test('fast steering changes direction and centers promptly at highway speed', () => {
  for (const id of showroom) {
    const s = setup(id)
    const c = s.car
    c.v = 32
    run(s, 10, { right: true })
    assert.ok(c.turn > 0.85 && c.yaw > 0.23, specs[id].name)
    run(s, 12, { left: true })
    assert.ok(c.turn < -0.8 && c.yaw < -0.14, specs[id].name)
    run(s, 18)
    assert.ok(Math.abs(c.turn) < 0.015 && Math.abs(c.yaw) < 0.04, specs[id].name)
  }
})

test('Showroom cars limit body movement and settle after a hard accelerating turn', () => {
  for (const id of showroom) {
    const c = createCar(0, 0, 0, id, 0)
    c.v = 20
    c.yaw = 0.4
    const sample = () => contacts(c, null, 0.01, 0, 0, false, false, false)
    const ride = sample()
    ride.accel = 9
    for (let i = 0; i < 100; i++) {
      sample()
      assert.ok(Math.abs(ride.roll) < 0.095 && Math.abs(ride.pitch) < 0.05, specs[id].name)
    }
    c.yaw = ride.accel = 0
    for (let i = 0; i < 60; i++) sample()
    assert.ok(Math.abs(ride.roll) < 0.008 && Math.abs(ride.pitch) < 0.002, specs[id].name)
  }
})

test('every vehicle has a lower speed limit and distinct power and mass affect launches', () => {
  for (const [kind, m] of specs.entries()) {
    assert.ok(m.mass > 0 && m.nm > 0 && m.kw > 0, m.name)
    assert.ok(m.speedLimit > 0 && m.speedLimit <= m.speed * 0.84, m.name)
    const c = createCar(0, 0, 0, kind, 0)
    const ride = contacts(c, null, 0.01, 0, 1, false, false, false)
    assert.ok(Number.isFinite(ride.drive) && ride.drive > 0, m.name)
  }
  const speedAfter = (id) => {
    const s = setup(id)
    run(s, 400, { up: true })
    return s.car.v
  }
  assert.ok(speedAfter(7) > speedAfter(10))
  assert.ok(speedAfter(13) > speedAfter(12))
  assert.ok(speedAfter(16) > speedAfter(15))
})

test('short steering taps change course promptly under power without oversteering at speed', () => {
  for (const id of showroom) {
    const s = setup(id)
    s.car.v = 16
    run(s, 10, { up: true, right: true })
    assert.ok(s.car.dir > 0.016 && s.car.dir < 0.04, specs[id].name)
    const fast = setup(id)
    fast.car.v = 32
    run(fast, 10, { up: true, right: true })
    assert.ok(fast.car.dir > 0 && fast.car.dir < s.car.dir, specs[id].name)
  }
})
