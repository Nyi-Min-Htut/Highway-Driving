import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/sim.js'
import { depart, ribbon, locate, logDrive, path, length, climate } from '../src/tour.js'
const make = (d, weather = 1, density = 0) => {
  const s = new Game([])
  s.people = []
  s.crossing = []
  s.cars = [s.home, ...s.patrol]
  assert.ok(depart(s, { d, kind: 16, hour: 17, dir: 1, weather, density }))
  return s
}
function run(s, t, k = {}) {
  for (let i = 0; i < 100 * t; i++) s.tick(0.01, k, 0)
}
test('Both city exits connect continuously across the pass and coast', () => {
  assert.equal(path[0].x, 0)
  assert.equal(path.at(-1).x, -480)
  for (let i = 1; i < length; i += 3) {
    for (const x of [-7, 2, 7]) {
      const q = ribbon(i, x),
        p = locate(q)
      assert.ok(Math.abs(p.d - i) < 0.8)
      assert.ok(Math.abs(p.r - x) < 0.08)
      assert.ok(p.y >= 0 && Math.abs(p.grade) < 0.25)
    }
  }
  const s = make(0)
  run(s, 5, { up: true })
  assert.ok(s.trip.place.d > 40)
  assert.equal(s.objective, null)
  s.toggleJob()
  assert.ok(s.objective && !s.trip)
})
test('Free Drive can stop at a service area, recharge and repair, leave and re-enter', () => {
  const s = make(2950)
  const c = s.car
  Object.assign(c, ribbon(2950, 11), { hp: 64, energy: 1 })
  run(s, 1)
  assert.ok(s.garage && c.energy > 20)
  assert.ok(s.purchase('fix'))
  assert.equal(c.hp, 100)
  assert.equal(s.trip.visits, 1)
  s.interact()
  run(s, 2.2)
  assert.equal(s.car, null)
  s.interact()
  run(s, 5)
  assert.equal(s.car, c)
  assert.equal(s.save.discoveries.length, 1)
})
test('Traffic follows elevations and responds to density, rain turns to snow and tunnels shelter the cabin', () => {
  const s = make(4750, 4, 3)
  run(s, 1)
  assert.equal(s.trip.sky, 7)
  const cars = s.roadCars.filter((c) => c.active)
  assert.ok(cars.length >= 12)
  for (const c of cars) assert.ok(Math.abs(c.y - locate(c).y) < 0.15)
  s.trip.density = 0
  Object.assign(s.car, ribbon(2120, 2))
  run(s, 0.1)
  assert.equal(s.trip.sky, 4)
  assert.ok(s.trip.cover)
  assert.ok(!cars.some((c) => c.active))
  climate(s, 600)
  assert.ok(s.night)
})
test('Mileage saves rewards, unlock and clean drive once', () => {
  const s = make(1000)
  const money = s.save.money
  assert.ok(!s.chooseCar(17))
  s.trip.challenge = true
  for (let i = 0; i < 3001; i++) logDrive(s, 1, 0.02)
  assert.equal(s.save.money - money, 775)
  assert.ok(s.chooseCar(17))
  assert.equal(new Game([], s.save).home.kind, 17)
})
