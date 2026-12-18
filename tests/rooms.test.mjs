import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRooms } from '../rooms.mjs'
const packet = (i, room = 'HILLS') => ({
  key: i.toString(16).padStart(32, '0'),
  room,
  car: {
    kind: 12,
    x: 4,
    z: -4320,
    y: 0,
    h: 0,
    v: 3,
    pitch: 0,
    lean: 0,
    turn: 0,
    color: 42,
    braking: true,
    secret: 1,
  },
})
test('room members see only other cars, never their keys or other rooms', () => {
  const send = createRooms()
  assert.deepEqual(send(packet(1), 0), { status: 200, id: 1, peers: [] })
  const result = send(packet(2), 100)
  assert.equal(result.id, 2)
  assert.equal(result.peers[0].kind, 12)
  assert.equal(result.peers[0].id, 1)
  assert.equal(result.peers[0].secret, undefined)
  assert.equal(result.peers[0].key, undefined)
  assert.deepEqual(send(packet(3, 'CITY'), 200).peers, [])
  const p = packet(1)
  p.car.x = 175
  send(p, 300)
  assert.equal(send(packet(2), 400).peers[0].x, 175)
  assert.equal(send({ ...p, car: null }, 500).status, 204)
  assert.deepEqual(send(packet(2), 600).peers, [])
})
test('room capacity and expiration allow rejoining', () => {
  const send = createRooms()
  for (let i = 0; i < 8; i++) assert.equal(send(packet(i), 0).status, 200)
  assert.equal(send(packet(8), 1).status, 409)
  assert.equal(send(packet(7), 1000).peers.length, 7)
  assert.equal(send(packet(8), 8100).peers.length, 1)
})
test('bad room, key, coordinates and unsupported models are rejected', () => {
  const send = createRooms()
  const p = packet(1)
  for (const v of [
    null,
    packet(2, '?'),
    { ...p, key: 'x' },
    ...['kind', 'x', 'turn', 'color'].map((k) => ({ ...p, car: { ...p.car, [k]: Infinity } })),
  ])
    assert.equal(send(v).status, 400)
  assert.equal(send(p).peers.length, 0)
})
