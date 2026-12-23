import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game, colors, createCar } from '../src/sim.js'
import { specs, showroom } from '../src/fleet.js'
import { dist, offset, nodeAt } from '../src/streets.js'
import { cabins, seated } from '../src/access.js'

function step(s, seconds, keys = {}) {
  for (let n = 0; n < Math.round(seconds * 100); n++) s.tick(0.01, keys, 0)
}
function street() {
  const events = []
  const s = new Game([], undefined, (name) => events.push(name))
  s.events = events
  s.people = []
  s.crossing = []
  s.cars = [s.home]
  s.running = false
  return s
}
function cab() {
  const s = street()
  s.interact()
  step(s, 1.93)
  const car = createCar(8, 113, 0, 5, 0xffad02)
  Object.assign(car, { parked: false, curb: true, driver: { look: 11 } })
  s.cars.push(car)
  Object.assign(s.hero, offset(car, 0, -1.55, -0.43))
  return { s, car }
}

test('a driver resists and can be blocked, and the driver survives as a pedestrian', () => {
  for (const block of [true, false]) {
    const { s, car } = cab(),
      driver = car.driver
    s.people = [
      {
        ...s.hero,
        x: 17,
        center: { x: 17, z: 113 },
        range: 15,
        h: 0,
        path: 0,
        pause: 0,
        speed: 0,
        pace: 1,
        cycle: 1,
      },
    ]
    s.interact()
    step(s, 1.28, { up: true })
    assert.equal(s.car, null)
    assert.equal(s.access.stage, 'resist')
    assert.equal(car.door, 1)
    assert.equal(car.v, 0)
    assert.ok(s.people[0].call > s.time)
    assert.ok(driver.pose.guard > 0.5)
    if (block) s.interact()
    step(s, 1.54)
    assert.equal(s.hero.hp, block ? 100 : 96)
    assert.ok(!s.heat)
    assert.ok(driver.pose.fall > 0.5)
    assert.equal(s.car, null)
    step(s, 1.43)
    assert.equal(s.car, car)
    assert.equal(car.door, 0)
    assert.equal(car.driver, null)
    assert.ok(s.people.includes(driver))
    assert.equal(s.events.filter((name) => name === 'door').length, 2)
    assert.equal(s.events.filter((name) => name === 'latch').length, 2)
    assert.equal(s.events.filter((name) => name === 'alert').length, 0)
    step(s, 2.5)
    assert.ok(dist(driver, car) > 3)
  }
})
test('cancel the approach, or recover during a struggle without copying an occupant', () => {
  const { s, car } = cab()
  s.hero.z += 2
  s.interact()
  step(s, 0.14)
  assert.equal(s.access.stage, 'approach')
  s.interact()
  assert.equal(s.access, null)
  assert.equal(car.door, 0)
  s.interact()
  step(s, 2)
  assert.ok(car.door > 0.8)
  s.recover()
  assert.equal(s.car, s.home)
  assert.equal(car.door, 0)
  assert.ok(car.driver && !car.driver.pose)
  assert.equal(s.people.length, 0)
  assert.ok(!car.owned)
})
test('door clearance and a safe walking route are required', () => {
  const s = street(),
    c = s.home
  const wall = (side) => ({ ...offset(c, c.h, 1.58 * side, 0), w: 0.27, d: 3, h: 4 })
  s.solids = [wall(-1), wall(1)]
  s.interact()
  assert.equal(s.access, null)
  assert.equal(s.toast.title, 'Door blocked')
  s.solids.pop()
  s.interact()
  assert.equal(c.doorSide, 1)
  step(s, 2.3)
  assert.ok(!s.car && s.hero.x > c.x + 1.5)
  s.interact()
  step(s, 2.6)
  assert.equal(s.car, c)
  assert.ok(!s.heat)
})
test('fast traffic is out of reach, slow traffic yields control only after closing', () => {
  const { s, car } = cab()
  Object.assign(car, { curb: false, v: 11, a: nodeAt(0, 160), b: nodeAt(0, 80), cruise: 12, lane: 6 })
  assert.equal(s.nearby, null)
  car.v = 2
  s.interact()
  step(s, 2.2)
  assert.equal(s.car, null)
  assert.equal(car.z, 113)
  step(s, 2)
  assert.equal(s.car, car)
  assert.equal(car.parked, true)
})
test('each personal model saves its paint, drives, stops and has an independent door motion', () => {
  assert.equal(showroom.length, 15)
  for (const kind of showroom) {
    const s = street()
    s.save.kmMeters = 3000
    assert.ok(s.chooseCar(kind, specs[kind].paint))
    const saved = new Game([], JSON.parse(JSON.stringify(s.save)))
    assert.equal(saved.car.kind, kind)
    assert.equal(saved.car.color, specs[kind].paint)
    assert.ok(Number.isFinite(seated(s.car).pose.hip))
    assert.ok(cabins[kind].length >= 1.95)
    step(s, 1, { up: true })
    assert.ok(s.car.v > 1.5 && s.car.v < 10, specs[kind].name)
    assert.ok(!s.chooseCar(kind, colors[2]))
    step(s, 1.4, { brake: true })
    s.interact()
    step(s, 0.72)
    assert.equal(s.car.door, 1)
    step(s, 1.2)
    assert.equal(s.car, null)
    s.interact()
    step(s, 2.24)
    assert.equal(s.car, s.home)
    assert.equal(s.home.door, 0)
  }
})
test('rain lengthens braking, braking settles at zero before reverse engages', () => {
  function brake(wet) {
    const s = street()
    s.raining = wet
    s.rain = wet ? 1 : 0
    s.car.v = 22
    step(s, 2, { down: true })
    return s
  }
  const dry = brake(false),
    wet = brake(true)
  assert.equal(Math.abs(dry.car.v), 0)
  assert.ok(wet.car.v > 3)
  step(dry, 0.25, { down: true })
  assert.ok(dry.car.v < 0)
})

test('a horn prompts the car ahead to signal and yield only when the next lane is clear', () => {
  const s = street()
  const car = createCar(6, 117, 0, 7, colors[2])
  Object.assign(car, {
    parked: false,
    v: 7,
    cruise: 10,
    lane: 6,
    a: nodeAt(0, 160),
    b: nodeAt(0, 80),
  })
  const blocker = createCar(2, 115, 0, 11, colors[1])
  s.cars.push(car, blocker)
  s.greet()
  step(s, 0.08)
  assert.equal(car.lane, 6)
  assert.ok(car.yieldUntil > s.time)
  blocker.active = false
  step(s, 0.08)
  assert.equal(car.lane, 2)
  assert.equal(car.indicator, -1)
  assert.equal(car.yieldUntil, 0)
  assert.ok(s.events.includes('horn'))
})

test('a crash interrupts a nearby conversation and sends both people running', () => {
  const s = new Game([])
  const pair = s.people.filter((a) => a.mate !== undefined && dist(a, s.car) < 12)
  assert.equal(pair.length, 2)
  step(s, 0.15)
  assert.ok(pair.some((a) => a.talk > s.time))
  s.impact(18, false)
  step(s, 0.38)
  for (const p of pair) {
    assert.ok(p.panic > s.time)
    assert.ok(p.speed > 3)
    assert.equal(p.talk, 0)
    assert.equal(p.chatUntil, 0)
  }
})
