import test from 'node:test'
import assert from 'node:assert/strict'
import { specs, hubPosition, treadWidth } from '../src/fleet.js'
import { createCar } from '../src/sim.js'
import { contacts } from '../src/contact.js'
import { cabins } from '../src/access.js'
import { readFileSync } from 'node:fs'

test('Every city, traffic and showroom car shares physical and visible axle coordinates', () => {
  for (const [kind, m] of specs.entries()) {
    assert.equal(cabins[kind].length, m.length / 2)
    const w = contacts(createCar(0, 0, 0, kind, 0), null, 0.01, 0, 0, false, false, false).wheels
    for (const [i, wheel] of w.entries()) {
      const p = hubPosition(m, i < 2, i % 2 ? 1 : -1)
      assert.equal(p.x, wheel.x)
      assert.equal(p.z, -wheel.z)
      assert.ok(Math.abs(p.z) + m.radius < m.length / 2)
      assert.ok(Math.abs(p.x) + treadWidth(m, i < 2) / 2 <= m.width / 2 + 0.01)
    }
    assert.ok(Math.abs(w[0].z - w[2].z - m.wheelbase) < 1e-6)
  }
})
test('Dedicated bodies and wheel geometry stay at metre scale across detail levels', () => {
  for (const m of specs.filter((m) => m.asset)) {
    for (let i = 0; i < 3; i++) {
      const glb = readFileSync('assets/' + m.asset + '-lod' + i + '.glb')
      assert.equal(glb.length, glb.readUInt32LE(8))
      const data = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)))
      const bounds = (name) =>
        data.accessors[data.meshes.find((mesh) => mesh.name === name).primitives[0].attributes.POSITION]
      const body = bounds('body'),
        tire = bounds('rim')
      assert.ok(Math.abs((body.max[2] - body.min[2]) * m.sz - m.length) < 0.055, m.name + ' length LOD' + i)
      assert.ok(Math.abs(body.max[1] - m.height) < 0.05, m.name + ' height LOD' + i)
      assert.ok(Math.abs(tire.min[1] + m.radius) < 0.032, m.name + ' tire LOD' + i)
      assert.ok(tire.max[2] < m.radius + 0.04 && tire.min[2] > -m.radius - 0.04)
      assert.ok(bounds('glass'))
    }
  }
})
