import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game, createCar } from '../src/sim.js'
import { repair } from '../src/damage.js'
import { transmission } from '../src/drivetrain.js'
import { signalPhase, nodeAt, offset } from '../src/streets.js'
import {
  startLedger,
  toggleSidearm,
  trace,
  fire,
  club,
  reload,
  magazine,
  targetRival,
} from '../src/ledger.js'

function empty() {
  const s = new Game([])
  s.cars = [s.car, ...s.patrol]
  s.people = []
  s.crossing = []
  return s
}
function tick(s, sec, k = {}) {
  for (let i = 0; i < Math.round(sec * 100); i++) s.tick(0.01, k, 0)
}
test('gearbox shifts under load without hunting, then selects reverse and neutral', () => {
  const c = empty().car
  const gears = new Set()
  for (let i = 0; i < 570; i++) {
    c.v = i / 10
    transmission(c, 0.01, 52, true)
    gears.add(c.gear)
    assert.ok(c.rpm >= 900 && c.rpm <= 8200)
  }
  assert.deepEqual([...gears], [0, 1, 2, 3, 4, 5, 6])
  c.v = 46
  transmission(c, 0.12, 52, false)
  assert.equal(c.gear, 6)
  c.v = -2
  transmission(c, 0.1, 52, false)
  assert.equal(c.gear, -1)
  c.v = 0
  transmission(c, 0.1, 52, false)
  assert.equal(c.gear, 0)
})
test('a front-right impact cracks the windshield and bends that wheel until repair', () => {
  const s = empty(),
    c = s.car
  s.impact(39, false, { ...offset(c, c.h, 0.92, 1.65), nx: 0.7, nz: -0.714 })
  assert.ok(c.glass[0] > 0.6 && c.glass[1] === 0)
  assert.ok(c.hubs[1] > 0.65 && c.pull > 0)
  assert.equal(c.hubs[0] + c.hubs[2] + c.hubs[3], 0)
  tick(s, 2, { up: true })
  assert.ok(c.h > 0.02)
  repair(c)
  assert.equal(c.hp, 100)
  assert.deepEqual(c.glass, [0, 0])
  assert.equal(
    c.hubs.reduce((a, b) => a + b),
    0
  )
  assert.equal(c.nose + c.tail + c.axle + c.pull, 0)
})
test('junction lights alternate, traffic stops before the crossing and moves on green', () => {
  const s = empty()
  for (let i = 0; i < 26; i += 0.1) assert.ok(signalPhase(i, 0) === 1 || signalPhase(i, 1) === 1)
  s.time = 14
  const c = createCar(2, 101, 0, 5, 0xffff00)
  Object.assign(c, { a: nodeAt(0, 160), b: nodeAt(0, 80), lane: 2, parked: false, cruise: 11, v: 10 })
  s.cars.push(c)
  tick(s, 5)
  assert.ok(c.z >= 92 && c.z < 100 && c.v < 0.01 && c.braking)
  s.time = 26
  tick(s, 1)
  assert.ok(c.v > 8 && !c.braking)
})
test('a pair crosses on the pedestrian phase, then waits on the opposite sidewalk', () => {
  const s = empty()
  s.crossing = new Game([]).crossing.slice(0, 2)
  s.people = s.crossing
  tick(s, 11.8)
  assert.ok(s.crossing[0].x < -11)
  tick(s, 7)
  assert.ok(Math.abs(s.crossing[0].x) < 3)
  tick(s, 7)
  assert.ok(s.crossing[0].x > 11 && s.crossing[1].x < -11)
})
test('shots cannot pass through walls or cars, shooting prompts flight and a reload takes time', () => {
  const s = empty()
  s.interact()
  tick(s, 1.9)
  toggleSidearm(s)
  const p = s.hero,
    o = { ...p, y: 1 },
    d = { x: 0, y: 0, z: -1 }
  const car = createCar(o.x, o.z - 8, Math.PI / 2, 1, 0x212222)
  s.cars.push(car)
  const barrier = { x: o.x, z: o.z - 4, w: 1, d: 0.1, h: 3 }
  s.solids = [barrier]
  assert.equal(trace(s, o, d).hit, barrier)
  s.solids = []
  assert.equal(trace(s, o, d).hit, car)
  s.people = [new Game([]).people[0]]
  const a = s.people[0]
  Object.assign(a, offset(p, 0, 2, 2))
  a.center = { x: a.x, z: a.z }
  fire(s, o, d)
  fire(s, o, d)
  assert.ok(car.hp < 100 && s.heat)
  assert.equal(p.ammo, magazine - 1)
  assert.ok(a.panic > 0)
  reload(s)
  tick(s, 0.61)
  assert.ok(p.reload > 0 && a.speed > 2)
  tick(s, 0.75)
  assert.equal(p.ammo, magazine)
  s.interact()
  tick(s, 2.4)
  assert.ok(s.car && !p.armed)
})
test('Black Ledger pauses the contract, checks the escape and pays once', () => {
  const s = empty()
  s.step = 1
  const money = s.save.money
  const waypoint = { x: -3, z: 10 }
  s.setGPS(waypoint)
  startLedger(s)
  assert.equal(s.ledger.phase, 'ambush')
  s.interact()
  tick(s, 1.9)
  toggleSidearm(s)
  for (let j = 0; j < 4; j++) {
    const a = targetRival(s),
      p = s.hero
    assert.ok(a)
    const h = Math.atan2(a.x - p.x, p.z - a.z)
    fire(s, { x: p.x, y: 1.42, z: p.z }, { x: Math.sin(h), z: -Math.cos(h), y: 0 })
    tick(s, 0.21)
  }
  assert.equal(s.ledger.phase, 'case')
  assert.ok(!s.hero.armed)
  Object.assign(s.hero, { x: s.target.x, z: s.target.z })
  tick(s, 0.01)
  assert.equal(s.ledger.phase, 'escape')
  assert.equal(s.heat, 2)
  s.recover(true)
  Object.assign(s.car, club)
  tick(s, 0.01)
  assert.equal(s.save.money, money)
  s.heat = 0
  tick(s, 0.5)
  assert.equal(s.ledger, null)
  assert.equal(s.save.money, money + 1850)
  assert.equal(s.save.ledgerRuns, 1)
  assert.equal(s.step, 1)
  assert.deepEqual(s.gps, waypoint)
})
test('a timed race blocks the side job, and patrol recovery cleans up a failed ambush', () => {
  const s = empty()
  s.timer = 5
  startLedger(s)
  assert.equal(s.ledger, null)
  s.timer = 0
  startLedger(s)
  s.interact()
  tick(s, 1.9)
  toggleSidearm(s)
  s.fail('Ambushed')
  tick(s, 3)
  assert.ok(s.car && !s.hero.armed)
  assert.equal(s.rivals.length, 0)
  assert.equal(s.ledger, null)
})
