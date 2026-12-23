import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game, defaultSave, colors } from '../src/sim.js'
import {
  offset,
  dist,
  nearestRoad,
  nodes,
  route,
  drops,
  garageSites,
  jobs,
  ramps,
  startPoint,
} from '../src/streets.js'

function advance(s, seconds, keys = {}, view = 0) {
  const n = Math.ceil(seconds * 90)
  for (let i = 0; i < n; i++) s.tick(seconds / n, keys, view)
}
function moveTo(s, p) {
  Object.assign(s.player, { x: p.x, z: p.z, v: 0, h: 0, dir: 0 })
}
function solo(save = defaultSave()) {
  const s = new Game([], save)
  s.cars = [s.home]
  return s
}
test('the entire street network is connected and GPS follows streets', () => {
  assert.equal(nodes.length, 69)
  for (const node of nodes) {
    const p = route(startPoint, node)
    assert.equal(dist(p.at(-1), node), 0)
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1],
        b = p[i]
      assert.ok(a.x === b.x || a.z === b.z)
      assert.ok(nearestRoad({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }).d < 9.3)
    }
  }
})
test('coasting, driving and steering work with omitted keys', () => {
  const s = solo()
  advance(s, 1)
  assert.equal(s.car.h, 0)
  assert.equal(s.car.z, 128)
  advance(s, 6, { up: true })
  assert.ok(s.car.v * 3.6 > 97 && s.car.v * 3.6 < 108)
  advance(s, 2.7, { up: true })
  assert.equal(s.step, 1)
  s.interact()
  assert.ok(s.car)
  advance(s, 0.42, { right: true, fast: true, up: true })
  assert.ok(s.car.h > 0.1)
  assert.ok(s.boost < 100)
  advance(s, 3.5, { brake: true })
  assert.equal(Math.abs(s.car.v), 0)
  s.interact()
  assert.equal(s.access.stage, 'open')
  advance(s, 1.9)
  assert.equal(s.car, null)
  advance(s, 0.25, { up: true, brake: true })
  assert.ok(s.hero.jump > 0)
  advance(s, 0.7)
  s.interact()
  advance(s, 2.5)
  assert.equal(s.car, s.home)
})
function useDoor(s) {
  s.interact()
  assert.ok(s.access)
  for (let i = 0; i < 600 && s.access; i++) s.tick(0.01, {}, 0)
  assert.equal(s.access, null)
}
test('all six contracts have working gates and pay exactly once', () => {
  const s = solo()
  const total = jobs.reduce((sum, j) => sum + j.fee, 0)
  for (const [i, j] of jobs.entries()) {
    assert.equal(s.job, j)
    for (let k = 0; k < j.steps.length; k++) {
      const p = s.objective
      assert.equal(s.step, k)
      moveTo(s, p)
      if (p.action === 'walk') {
        s.missions(0.01)
        assert.equal(s.step, k)
        useDoor(s)
      } else if (p.action === 'swap') {
        s.missions(0.01)
        assert.equal(s.step, k)
        moveTo(s, offset(p, 0, 3.6, 0))
        useDoor(s)
        useDoor(s)
        assert.equal(s.car, s.getaway)
      } else if (!s.car) {
        useDoor(s)
        moveTo(s, p)
      }
      s.missions(0.5)
      if (p.action === 'walk') useDoor(s)
    }
    assert.equal(s.save.job, i + 1)
    if (j.time) assert.ok(s.save.best[j.name] > 0)
  }
  assert.equal(s.save.money, 1250 + total)
  assert.equal(s.running, false)
  s.toggleJob()
  assert.equal(s.job, jobs[0])
  assert.ok(s.running)
})
test('race timeout returns to the start and cannot be bypassed with GPS', () => {
  const s = solo({ ...defaultSave(), job: 1 })
  moveTo(s, s.target)
  s.missions(0.1)
  assert.ok(s.timer > 0)
  s.setGPS(drops[1])
  assert.equal(s.gps, null)
  s.missions(s.timer + 0.3)
  assert.equal(s.step, 0)
  assert.equal(s.save.job, 1)
})
test('temporary waypoint pauses the current objective and clears on arrival', () => {
  const s = solo()
  s.setGPS(garageSites[0])
  moveTo(s, s.objective)
  s.missions(0.1)
  assert.equal(s.step, 0)
  moveTo(s, s.gps)
  s.missions(0.1)
  assert.equal(s.gps, null)
  assert.deepEqual(s.target, s.objective)
})
test('collision damage, recovery and roadside assistance', () => {
  const s = solo()
  s.solids = [{ x: 5.7, z: 80, w: 12, d: 8, h: 6 }]
  advance(s, 4.2, { up: true })
  assert.ok(s.car.z > 88)
  assert.ok(s.car.hp < 100)
  s.impact(1000, false)
  if (!s.resetTime) {
    s.cooldown = 0
    s.impact(1000, false)
  }
  advance(s, 3)
  assert.equal(s.car.hp, 100)
  assert.equal(s.save.money, 1100)
  s.interact()
  s.recover()
  assert.equal(s.car, s.home)
})
test('stealing a parked car keeps the streets police-free', () => {
  const s = new Game([])
  s.interact()
  advance(s, 1.9)
  const target = s.cars.find((c) => c.parked && !c.owned && c.z === 148)
  moveTo(s, offset(target, target.h, -1.6, -0.4))
  s.interact()
  advance(s, 2.3)
  assert.equal(s.car, target)
  assert.ok(!s.cars.some((c) => c.police))
  advance(s, 4)
  assert.equal(s.car, target)
})
test('garage upgrades, paint and stash funds persist without repeat payouts', () => {
  const s = solo()
  moveTo(s, garageSites[0])
  assert.ok(s.purchase('paint', 1))
  assert.equal(s.car.color, colors[1])
  assert.ok(s.purchase('engine'))
  assert.equal(s.purchase('engine'), false)
  const before = s.save.money
  for (const p of drops) {
    moveTo(s, p)
    s.missions(0.1)
    s.missions(0.1)
  }
  assert.equal(s.save.money, before + 250 * drops.length)
  const next = solo(JSON.parse(JSON.stringify(s.save)))
  assert.equal(next.save.engine, 1)
  assert.equal(next.home.color, colors[1])
  assert.equal(next.save.found.length, drops.length)
})
test('each ramp launches a car, records the landing and pays once', () => {
  const s = solo()
  for (const [index, r] of ramps.entries()) {
    const before = s.save.money
    for (let j = 0; j < 2; j++) {
      Object.assign(s.car, offset(r, r.h, 0, -7), { h: r.h, dir: r.h, v: 32 })
      advance(s, 0.42, { up: true })
      assert.ok(s.car.air)
      advance(s, 2.1, { up: true })
      assert.equal(s.car.air, null)
      assert.ok(s.save.stunts[index] >= 12)
      assert.equal(s.save.money, before + 350)
    }
  }
})
test('traffic stays active over 150 simulated seconds', () => {
  const s = new Game([])
  for (let i = 0; i < 7500; i++) s.tick(0.02, {}, 0)
  assert.ok(s.cars.every((c) => [c.x, c.z, c.v, c.h].every(Number.isFinite)))
  const traffic = s.cars.filter((c) => c.active && !c.parked)
  assert.ok(traffic.filter((c) => c.v > 3).length > traffic.length * 0.5)
})

test('city launches build progressively and keep the same pace across frame rates', () => {
  for (const hz of [75, 90, 120]) {
    const s = solo()
    s.people = s.crossing = []
    let ticks = 0
    while (s.car.v * 3.6 < 100 && ticks < 7 * hz) {
      s.tick(1 / hz, { up: true }, 0)
      ticks++
      if (ticks === 2 * hz) assert.ok(s.car.v * 3.6 > 32 && s.car.v * 3.6 < 40)
    }
    assert.ok(ticks / hz >= 5.6 && ticks / hz <= 6.1)
    assert.ok(Math.abs(s.car.z - 128) > 75)
  }
})
