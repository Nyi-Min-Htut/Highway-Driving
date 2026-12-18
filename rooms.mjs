import { specs } from './src/fleet.js'

// Each browser owns one private random session key. Only a room-local number and
// a bounded set of car properties are ever forwarded to the other drivers.
const limits = { x: 10000, y: 2000, z: 10000, h: 1e6, v: 200, turn: 4, pitch: 4, lean: 4 }
export function createRooms() {
  const rooms = new Map()
  let sweep = 0
  return function exchange(packet, now = Date.now()) {
    const { room, key, car } = packet ?? {}
    if (
      typeof room !== 'string' ||
      !/^[A-Z0-9-]{3,16}$/.test(room) ||
      typeof key !== 'string' ||
      !/^[a-f0-9]{32}$/.test(key)
    )
      return { status: 400 }
    if (now >= sweep) {
      for (const [code, peers] of rooms) {
        for (const [token, p] of peers) if (now - p.time >= 8000) peers.delete(token)
        if (!peers.size) rooms.delete(code)
      }
      sweep = now + 500
    }
    let group = rooms.get(room)
    if (car === null) {
      group?.delete(key)
      if (!group?.size) rooms.delete(room)
      return { status: 204 }
    }
    if (
      !car ||
      !Number.isInteger(car.kind) ||
      !specs[car.kind] ||
      !Number.isInteger(car.color) ||
      car.color < 0 ||
      car.color > 0xffffff
    )
      return { status: 400 }
    const state = { kind: car.kind, color: car.color, braking: car.braking === true }
    for (const [field, max] of Object.entries(limits)) {
      if (!Number.isFinite(car[field]) || Math.abs(car[field]) > max) return { status: 400 }
      state[field] = car[field]
    }
    if (!group) {
      if (rooms.size >= 128) return { status: 503 }
      rooms.set(room, (group = new Map()))
    }
    const peers = []
    let id = group.get(key)?.state.id
    for (const [token, p] of group) if (token !== key) peers.push(p.state)
    if (!id) {
      if (group.size >= 8) return { status: 409 }
      id = 1
      while (peers.some((p) => p.id === id)) id++
    }
    state.id = id
    group.set(key, { state, time: now })
    return { status: 200, id, peers }
  }
}
const exchange = createRooms()
export async function drive(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Content-Type', 'application/json')
  if (
    req.method !== 'POST' ||
    req.headers['content-type'] !== 'application/json' ||
    req.headers['sec-fetch-site'] === 'cross-site'
  )
    return res.writeHead(403).end()
  try {
    let data = ''
    for await (const part of req) {
      if (data.length + part.length > 1024) return res.writeHead(413).end()
      data += part
    }
    const { status, ...result } = exchange(JSON.parse(data))
    res.writeHead(status).end(JSON.stringify(result))
  } catch {
    if (!res.headersSent) res.writeHead(400).end()
  }
}
