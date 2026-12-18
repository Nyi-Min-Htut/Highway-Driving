import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game, createCar, defaultSave } from '../src/sim.js'
import { crush } from '../src/damage.js'
import { garageSites, offset, dist } from '../src/streets.js'

function emptyRoad(armor = 0) {
  const game = new Game([], { ...defaultSave(), armor })
  game.cars = [game.car]
  game.people = []
  return game
}
function advance(game, seconds, keys = {}) {
  for (let i = 0; i < Math.round(seconds * 100); i++) game.tick(0.01, keys, 0)
}

test('a wall dents the front, and armor reduces both the dent and loss of condition', () => {
  const impact = (armor) => {
    const s = emptyRoad(armor)
    s.solids = [{ x: s.car.x, z: s.car.z - 12, w: 5, d: 1, h: 4 }]
    s.car.v = 28
    advance(s, 0.36)
    assert.equal(s.car.dents.length, 1)
    assert.ok(s.car.dents[0].z < -2)
    assert.ok(s.car.v < 0)
    return s.car
  }
  const bare = impact(0),
    reinforced = impact(3)
  assert.ok(reinforced.hp > bare.hp)
  assert.ok(reinforced.dents[0].strength < bare.dents[0].strength)
})

test('car-to-car collision deforms both vehicles at opposite ends and transfers momentum', () => {
  const s = emptyRoad()
  const c = s.car,
    victim = createCar(c.x, c.z - 8, 0, 1, 0x303030)
  s.cars.push(victim)
  const before = victim.z
  c.v = 24
  advance(s, 0.25)
  assert.equal(c.dents.length, 1)
  assert.equal(victim.dents.length, 1)
  assert.ok(c.dents[0].nz < -0.9)
  assert.ok(victim.dents[0].nz > 0.9)
  assert.ok(victim.hp < 100 && c.hp < 100 && victim.z < before)
  assert.ok(s.heat > 0)
  const otherDents = structuredClone(victim.dents)
  c.v = 0
  s.interact()
  advance(s, 1.9)
  assert.equal(s.car, null)
  s.interact()
  advance(s, 2.4)
  assert.equal(s.car, c)
  assert.equal(c.dents.length, 1)
  s.heat = 0
  Object.assign(c, garageSites[0])
  assert.ok(s.purchase('fix'))
  assert.equal(c.hp, 100)
  assert.deepEqual(c.dents, [])
  assert.deepEqual(victim.dents, otherDents)
})
test('right door deforms in car space after a turn, leaving the opposite side intact', () => {
  const s = emptyRoad()
  s.car.h = Math.PI / 2
  const p = offset(s.car, s.car.h, 1, 0)
  s.impact(30, false, { ...p, nx: 0, nz: 1 })
  const dent = s.car.dents[0]
  assert.ok(dent.x > 0.99 && Math.abs(dent.z) < 0.001)
  const original = new Float32Array([1, 0.55, 0, -1, 0.55, 0, 0, 0.5, -2.25])
  const result = original.slice(),
    wear = new Float32Array(3)
  crush(original, result, wear, s.car.dents)
  assert.ok(result[0] < 0.9 && wear[0] > 0)
  assert.deepEqual(result.slice(3), original.slice(3))
  assert.equal(original[0], 1)
  crush(original, result, wear, [])
  assert.deepEqual(result, original)
  assert.deepEqual(wear, new Float32Array(3))
})

test('parking bumps do not damage paint, repeat hits accumulate and recovery preserves dents', () => {
  const s = emptyRoad()
  s.impact(3, false)
  assert.deepEqual(s.car.dents, [])
  s.impact(17, false)
  advance(s, 0.6)
  s.car.v = -10
  s.impact(10, false)
  assert.ok(s.car.dents[1].z > 2)
  s.recover()
  assert.equal(s.car.dents.length, 2)
  s.restart()
  assert.equal(s.car.hp, 100)
  assert.deepEqual(s.car.dents, [])
})

test('walking blends into a sprint and nearby pedestrians acknowledge the player', () => {
  const s = emptyRoad()
  s.interact()
  advance(s, 1.9)
  const start = { ...s.hero }
  advance(s, 1, { up: true })
  const walking = dist(s.hero, start)
  assert.ok(walking > 1.3 && walking < 1.9)
  const from = { ...s.hero }
  advance(s, 1, { up: true, fast: true })
  assert.ok(dist(s.hero, from) > walking * 2.5)
  advance(s, 0.5)
  const here = offset(s.hero, 0, 2, 1)
  const pedestrian = {
    ...here,
    h: 0,
    path: 0,
    speed: 0,
    pause: 0,
    range: 15,
    center: here,
    pace: 1,
    cycle: 0,
  }
  s.people.push(pedestrian)
  s.greet()
  assert.ok(pedestrian.wave > s.hero.wave)
  advance(s, 1)
  assert.equal(pedestrian.speed, 0)
  assert.ok(Math.abs(pedestrian.h) > 1)
})
