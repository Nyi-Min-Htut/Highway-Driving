import test from 'node:test'
import assert from 'node:assert/strict'
import { specs } from '../src/fleet.js'
import { exhaustLoop, exhaustProfile } from '../src/exhaust.js'

test('every combustion vehicle has a centered, bounded exhaust loop and the EV has none', () => {
  for (const [id, model] of specs.entries()) {
    if (model.engine === 'Electric') {
      assert.equal(exhaustProfile(id), null)
      continue
    }
    const data = exhaustLoop(id)
    assert.equal(data.length, 24000)
    assert.ok(
      data.every((value) => Math.abs(value) <= 1),
      model.name
    )
    assert.ok(Math.abs(data.reduce((sum, x) => sum + x, 0) / data.length) < 1e-6)
    assert.ok(data.some((x) => Math.abs(x) > 0.9))
  }
})
test('exhaust profiles distinguish small engines, sports cars and luxury cars', () => {
  assert.deepEqual(
    [21, 12, 9, 22, 10].map((id) => exhaustProfile(id).cylinders),
    [4, 6, 8, 10, 12]
  )
  assert.notDeepEqual(exhaustLoop(8), exhaustLoop(12))
  assert.ok(exhaustProfile(20).level < exhaustProfile(9).level)
})
