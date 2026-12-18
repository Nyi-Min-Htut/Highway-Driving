import { clamp, dist, heading } from './streets.js'
import { dent } from './damage.js'

export const club = { x: -13.6, z: 107.5 }
const caseSite = { x: 14.4, z: 108 }
export const magazine = 10
export function holster(hero) {
  hero.armed = false
  hero.reload = 0
}
export function reload(s) {
  const p = s.hero
  if (!p.armed || p.reload || p.ammo === magazine) return
  p.reload = 1.28
  s.signal('mag')
}
export function toggleSidearm(s) {
  if (s.car || s.resetTime) return
  const p = s.hero
  if (p.armed) holster(p)
  else {
    p.armed = true
    p.wave = -20
    s.signal('mag')
  }
}

// Intersect the view ray with a box in the object's local frame, including
// height. This keeps walls, parked cars, and the road between shots and targets.
function boxRay(o, d, b, w, h, l, y, rot = 0) {
  const co = Math.cos(rot),
    si = Math.sin(rot)
  const x = o.x - b.x,
    z = o.z - b.z
  let near = 0,
    far = 95
  for (const [u, v, r] of [
    [x * co + z * si, d.x * co + d.z * si, w],
    [o.y - y, d.y, h],
    [z * co - x * si, d.z * co - d.x * si, l],
  ]) {
    if (Math.abs(v) < 1e-7) {
      if (Math.abs(u) > r) return Infinity
      continue
    }
    const a = (-r - u) / v,
      c = (r - u) / v
    near = Math.max(near, Math.min(a, c))
    far = Math.min(far, Math.max(a, c))
    if (near > far) return Infinity
  }
  return near
}
function direction(o, q) {
  const x = q.x - o.x,
    y = q.y - o.y,
    z = q.z - o.z
  const length = Math.hypot(x, y, z) || 1
  return { x: x / length, y: y / length, z: z / length }
}
export function trace(s, o, d, includeRivals = true, ignoreCar = null) {
  let length = 95,
    hit = null
  const take = (b, t) => {
    if (t < length) {
      length = t
      hit = b
    }
  }
  if (d.y < 0) take(null, (0.03 - o.y) / d.y)
  for (const b of s.solids) {
    if (Math.abs(o.x - b.x) > length + b.w || Math.abs(o.z - b.z) > length + b.d) continue
    take(b, boxRay(o, d, b, b.w, b.h / 2, b.d, b.h / 2))
  }
  for (const car of s.cars)
    if (car.active && car !== ignoreCar && dist(o, car) < length + 3) {
      const top = car.kind === 0 ? 1.12 : car.kind === 2 ? 1.69 : 1.4
      take(car, boxRay(o, d, car, 0.98, 0.39, 2.26, 0.46 + car.y, car.h))
      take(car, boxRay(o, d, car, 0.8, (top - 0.8) / 2, 1.12, 0.4 + top / 2 + car.y, car.h))
    }
  if (includeRivals) for (const a of s.rivals) if (!a.down) take(a, boxRay(o, d, a, 0.39, 0.89, 0.39, 0.94))
  return { hit, length, x: o.x + d.x * length, y: o.y + d.y * length, z: o.z + d.z * length }
}

export function targetRival(s, p = s.hero) {
  let best = null,
    shortest = 48
  for (const a of s.rivals) {
    if (a.down) continue
    const r = dist(p, a)
    const origin = { ...p, y: 1.42 }
    const d = direction(origin, { ...a, y: 1.36 })
    if (r < shortest && trace(s, origin, d).hit === a) {
      shortest = r
      best = a
    }
  }
  return best
}

function shot(s, from, point) {
  from.fired = s.time
  s.bullets.push({ from, time: s.time, x: point.x, y: point.y, z: point.z })
  if (s.bullets.length > 8) s.bullets.shift()
  s.signal(from === s.hero ? 'fire' : 'returnFire')
  for (const a of s.people)
    if (dist(a, from) < 33) {
      a.panic = s.time + 4.8
      a.flee = from
      a.wave = -40
      a.attention = 0
    }
}
export function fire(s, eye, d) {
  const p = s.hero
  if (s.car || s.resetTime || !p.armed || p.reload || s.time - p.fired < 0.194) return
  if (!p.ammo) {
    reload(s)
    return
  }
  p.ammo--
  const target = trace(s, eye, d)
  const origin = { x: p.x, y: 1.42 + p.jump, z: p.z }
  const dir = direction(origin, target)
  const point = trace(s, origin, dir)
  shot(s, p, point)
  const hit = point.hit
  if (hit?.rival) {
    hit.alert = true
    hit.hp -= 1
    hit.stagger = s.time + 0.33
    p.confirm = s.time + 0.17
    if (hit.hp <= 0) {
      hit.down = true
      hit.armed = false
    }
  } else if (hit?.dents) {
    hit.hp = Math.max(1, hit.hp - 6)
    const normal = Math.hypot(dir.x, dir.z) || 1
    if (point.y > 0.79)
      hit.glass[(point.z - hit.z) * Math.cos(hit.h) - (point.x - hit.x) * Math.sin(hit.h) > 0 ? 1 : 0] = 1
    dent(hit, { ...point, nx: dir.x / normal, nz: dir.z / normal }, 9)
    hit.braking = true
    hit.wait = 0.65
    p.confirm = s.time + 0.15
  }
  if (s.ledger?.phase !== 'ambush' || hit?.dents) {
    if (!s.heat) s.wanted(1)
    else s.seen = Math.max(s.seen, 13)
  }
  if (!p.ammo) reload(s)
}

export function startLedger(s) {
  if (s.resetTime) return
  if (s.ledger) {
    endLedger(s)
    s.announce('Black Ledger', 'Job abandoned')
    return
  }
  if (s.timer || s.heat) {
    s.announce('Palm Club', 'Finish the race or evade the patrol first')
    return
  }
  s.ledger = { phase: 'ambush', previousGPS: s.gps }
  s.gps = null
  s.rivals = [
    { x: 13.9, z: 111.5 },
    { x: 16.2, z: 104.4 },
  ].map((p, i) => ({
    ...p,
    home: p,
    h: Math.PI,
    cycle: i * 2,
    rival: true,
    armed: true,
    hp: 2,
    speed: 0,
    next: s.time + 2 + i * 1.1,
  }))
  s.announce('Black Ledger', 'Palm Club  /  Take the ledger from the Moretti crew', 'alert', 3.5)
  s.navigation()
}
export function endLedger(s) {
  s.gps = s.ledger?.previousGPS || null
  s.ledger = null
  s.rivals = []
  s.navigation()
}
export function ledgerObjective(s) {
  if (!s.ledger) return null
  switch (s.ledger.phase) {
    case 'ambush':
      return {
        ...caseSite,
        text: s.car
          ? 'Stop at the promenade • Exit with F'
          : !s.hero.armed
            ? 'Draw your pistol with E'
            : 'Stop the Moretti crew  •  ' + s.rivals.filter((a) => !a.down).length + ' left',
      }
    case 'case':
      return { ...caseSite, text: 'Collect the ledger on foot' }
    default:
      return {
        ...club,
        text: !s.car ? 'Get in a car' : s.heat ? 'Lose the patrol' : 'Drive to the Palm Club',
      }
  }
}

export function updateLedger(s, dt) {
  const hero = s.hero
  if (hero.reload > 0) {
    hero.reload = Math.max(0, hero.reload - dt)
    if (!hero.reload) {
      hero.ammo = magazine
      s.signal('mag')
    }
  }
  if (!s.ledger) return
  const p = s.player,
    phase = s.ledger.phase
  if (phase === 'ambush') {
    for (const [i, a] of s.rivals.entries()) {
      if (a.down) continue
      const r = dist(p, a)
      a.h = heading(a, p)
      if (r < 26 && (!s.car || a.alert)) a.alert = true
      if (!a.alert || r > 43 || a.stagger > s.time) continue
      const dx = Math.sin(s.time * 1.6 + i) * 0.56
      a.speed = Math.abs(dx)
      a.x = clamp(a.x + dt * dx, a.home.x - 1, a.home.x + 1)
      a.cycle += dt * a.speed * 4.8
      if (a.next > s.time) continue
      const o = { x: a.x, z: a.z, y: 1.46 }
      const q = { x: p.x, z: p.z, y: s.car ? 0.87 : 1.26 + hero.jump }
      const d = direction(o, q),
        cover = trace(s, o, d, false, s.car)
      if (cover.length < r - 0.17) continue
      a.next = s.time + 2.4 + i * 0.38
      const miss = Math.abs(Math.sin(s.time * 3.2 + i)) < 0.42 || p.speed > 4 || Math.abs(p.v) > 8
      if (miss) q.x += 1.5
      shot(s, a, q)
      if (!miss) {
        s.hit = 0.23
        if (s.car) s.car.hp = Math.max(0, s.car.hp - 5)
        else hero.hp = Math.max(0, hero.hp - 9)
        if (!hero.hp || s.car?.hp === 0) {
          s.fail('Ambushed')
          return
        }
      }
    }
    if (s.rivals.every((a) => a.down)) {
      s.ledger.phase = 'case'
      holster(hero)
      s.announce('Crew stopped', 'Grab the ledger on the promenade')
    }
  } else if (phase === 'case') {
    if (!s.car && dist(p, caseSite) < 2.35) {
      s.ledger.phase = 'escape'
      s.wanted(2)
      s.announce('Ledger secured', 'Get in a car and lose the patrol', 'alert')
    }
  } else if (!s.heat && s.car && dist(p, club) < 8.7) {
    endLedger(s)
    s.save.money += 1850
    s.save.ledgerRuns = (s.save.ledgerRuns || 0) + 1
    s.store()
    s.announce('Palm Club paid up', '+$1,850   •   Black Ledger', 'cash', 4)
  }
}
