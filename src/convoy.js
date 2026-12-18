import { specs } from './fleet.js'
import { seated } from './access.js'
import { createCar } from './sim.js'
import { dist, angle, offset } from './streets.js'
import { locate } from './tour.js'

const headers = { 'Content-Type': 'application/json' }
const online = () => ['http:', 'https:'].includes(location.protocol)

export function convoy(game, carMesh, fleet) {
  const label = document.getElementById('roomStatus')
  const field = document.getElementById('roomCode')
  if (!online()) {
    field.disabled = true
    field.placeholder = 'Run npm run multiplayer, then open the server URL'
    return () => {}
  }
  const invite = new URLSearchParams(location.hash.slice(1)).get('room') || ''
  if (/^[a-zA-Z0-9-]{3,16}$/.test(invite)) field.value = invite
  const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (v) =>
    v.toString(16).padStart(2, '0')
  ).join('')
  const drivers = new Map(),
    pool = [],
    seats = Array.from({ length: 9 }, (_, look) => ({ look }))
  game.peers = []
  let room = '',
    trip = null,
    pending = false,
    last = 0,
    retry = 0
  function release(peer) {
    if (!peer.model) return
    peer.model.g.visible = false
    pool.push(peer.model)
    peer.model = null
    // Keep a small pool when drivers change vehicles.
    if (pool.length > 7) pool.shift().g.removeFromParent()
  }
  function clear() {
    for (const peer of drivers.values()) release(peer)
    drivers.clear()
    game.peers = []
  }
  function leave() {
    if (room)
      fetch('/drive', {
        method: 'POST',
        headers,
        keepalive: true,
        body: JSON.stringify({ key, room, car: null }),
      }).catch(() => {})
    room = ''
    trip = null
    clear()
    label.hidden = true
  }
  window.addEventListener('pagehide', leave)
  function sync(peers) {
    for (const [id, p] of drivers)
      if (!peers.some((q) => q.id === id && q.kind === p.car.kind)) {
        release(p)
        drivers.delete(id)
      }
    for (const q of peers) {
      if (!drivers.has(q.id)) {
        const car = createCar(q.x, q.z, q.h, q.kind, q.color)
        Object.assign(car, q, { parked: false })
        drivers.set(q.id, { car })
      }
      drivers.get(q.id).target = q
    }
    game.peers = Array.from(drivers.values(), (p) => p.car)
  }
  async function exchange() {
    const active = game.trip?.room || ''
    if (active !== room || (game.trip !== trip && active)) {
      leave()
      if (!active) return
      room = active
      trip = game.trip
      last = retry = 0
      label.hidden = false
      label.textContent = room + ' · Connecting…'
    }
    if (!room || pending || performance.now() < retry) return
    const code = room,
      current = trip
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 3500)
    pending = true
    try {
      const c = game.car
      const car = c
        ? Object.fromEntries(
            ['x', 'y', 'z', 'h', 'turn', 'pitch', 'lean', 'v', 'kind', 'color', 'braking'].map((k) => [
              k,
              c[k],
            ])
          )
        : null
      const res = await fetch('/drive', {
        method: 'POST',
        headers,
        body: JSON.stringify({ room, key, car }),
        signal: controller.signal,
      })
      if (code !== room || current !== trip) return
      if (res.status === 204) {
        clear()
        label.textContent = room + ' · Enter a car to rejoin'
        retry = performance.now() + 500
        return
      }
      if (!res.ok) throw new Error(String(res.status))
      const { id, peers } = await res.json()
      if (current !== game.trip || code !== room || !Array.isArray(peers)) return
      // Separate stationary cars that picked the same departure.
      if (
        !last &&
        game.car === c &&
        trip.seconds < 4 &&
        Math.abs(c.v) < 0.1 &&
        peers.some((q) => dist(q, c) < 3)
      ) {
        for (let i = 1; i <= 7; i++) {
          const p = offset(c, c.h, trip.spur ? 0 : (i % 2) * 4, 7 * (trip.spur ? i : Math.floor(i / 2)))
          if (
            peers.some((q) => dist(q, p) < 3.5) ||
            game.cars.some((q) => q.active && q !== c && dist(q, p) < 4)
          )
            continue
          const place = locate(p)
          if (place && Math.abs(place.r) > 7.6 && !trip.spur) continue
          Object.assign(c, p, { y: place ? place.y + 0.02 : c.y })
          break
        }
      }
      sync(peers)
      last = performance.now()
      const near = Math.min(...peers.map((q) => dist(c, q)))
      label.textContent =
        room +
        ' · #' +
        id +
        ' · ' +
        (1 + peers.length) +
        ' online' +
        (peers.length ? ' · ' + Math.round(near) + ' m' : '')
    } catch (e) {
      if (code !== room || current !== trip) return
      retry = performance.now() + 1800
      clear()
      label.textContent =
        room +
        (e.message === '409'
          ? ' · Room full'
          : e.message === '404'
            ? ' · Server unavailable'
            : ' · Reconnecting…')
    } finally {
      clearTimeout(timeout)
      pending = false
    }
  }
  setInterval(exchange, 100)
  return function drawPeers(dt, driverFor) {
    const blend = 1 - Math.exp(-dt * 14)
    const ahead = Math.min(0.18, (performance.now() - last) * 0.001)
    for (const peer of drivers.values()) {
      const { target: q, car: c } = peer
      const end = offset(q, q.h, 0, q.v * ahead)
      const t = dist(c, q) > 22 ? 1 : blend
      c.x += (end.x - c.x) * t
      c.z += (end.z - c.z) * t
      c.h += angle(q.h - c.h) * t
      for (const k of ['y', 'v', 'turn', 'lean', 'pitch']) c[k] += (q[k] - c[k]) * t
      c.braking = q.braking
      c.color = q.color
      c.wheelAngle -= (dt * c.v) / specs[c.kind].radius
      const distance = dist(c, game.player)
      if (distance > 160 || distance < 2.4 || game.trip !== trip) {
        if (peer.model) peer.model.g.visible = false
        continue
      }
      if (!peer.model) {
        const i = pool.findIndex((m) => m.id === q.kind)
        peer.model = i < 0 ? carMesh(fleet, q.kind, q.color) : pool.splice(i, 1)[0]
      }
      if (distance < 24) {
        const driver = driverFor(seats[q.id])
        driver.root.visible = true
        driver.move(seated(c), game.time, dt, c.y)
      }
      peer.model.g.visible = true
      peer.model.update(c, game.time, game.trip.cover ? 0.14 : game.day, distance, false, true, game.rain)
    }
  }
}
