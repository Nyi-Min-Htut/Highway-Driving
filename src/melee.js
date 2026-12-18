import { offset, angle, heading, dist, clamp } from './streets.js'
const moves = { punch: [0.46, 15], kick: [0.72, 26], block: [0.81, 9], dodge: [0.38, 17] }
export function release(s) {
  const f = s.fight
  if (!f) return
  if (f.target) {
    f.target.pose = null
    if (!f.target.health) f.target.health = 100
  }
  if (!s.access) s.hero.pose = null
  s.fight = null
}
export function attempt(s, key) {
  const p = s.hero
  if (!moves[key] || s.access || s.car || p.armed || p.jump || s.resetTime || s.fight?.action) return
  const [duration, cost] = moves[key]
  if ((p.stamina ?? 100) < cost) return
  p.stamina = (p.stamina ?? 100) - cost
  const f = (s.fight ??= { target: null })
  f.action = key
  f.left = duration
  f.hit = false
  if (!f.target) {
    f.target = s.people
      .filter((a) => dist(p, a) < 2.12 && Math.cos(heading(p, a) - p.h) > 0.1 && !(a.panic > s.time))
      .sort((a, b) => dist(a, p) - dist(b, p))[0]
    f.reply = 1.07
  }
  f.expire = s.time + 3.5
}
export function fightStep(s, dt, resolve) {
  const p = s.hero,
    f = s.fight
  if (!f?.action) p.stamina = Math.min(100, (p.stamina ?? 100) + dt * 19)
  if (!f) return
  if (s.car || s.access || s.resetTime || p.armed || s.time > f.expire) return release(s)
  const a = f.target
  function push(o, h, d, x = 0) {
    const q = offset(o, h, x, d)
    resolve(q, 0.36, s.solids)
    if (s.land(q) && !s.cars.some((c) => c.active && dist(c, q) < 1.21)) Object.assign(o, q)
  }
  const key = f.action
  const t = key ? clamp(1 - f.left / moves[key][0], 0, 1) : 0
  const arc = Math.sin(Math.PI * t)
  p.pose = {
    guard: key === 'block' ? 1 : 0.53,
    strike: key === 'punch' ? arc : 0,
    kick: key === 'kick' ? arc : 0,
    duck: key === 'dodge' ? arc : 0,
    recoil: Math.max(0, 1 - (s.time - (f.hurt ?? -1)) * 3.6),
  }
  if (key === 'dodge') push(p, p.h, -1.3 * dt, 3.3 * arc * dt)
  if (a) {
    const d = dist(a, p),
      h = heading(p, a)
    if (d > 2.8 || !s.people.includes(a) || s.time < a.panic) return release(s)
    p.h = angle(p.h + angle(h - p.h) * (1 - Math.exp(-dt * 16)))
    a.h = angle(a.h + angle(h + Math.PI - a.h) * (1 - Math.exp(-dt * 15)))
    a.speed = 0
    a.talk = a.chatUntil = 0
    if (a.health !== 0 && !f.hit && t >= 0.46 && (key === 'punch' || key === 'kick')) {
      f.hit = true
      if (
        d < (key === 'kick' ? 1.69 : 1.35) &&
        Math.cos(h - p.h) > 0.67 &&
        !resolve(offset(p, h, 0, d / 2), 0.29, s.solids)
      ) {
        f.impact = s.time
        a.health = Math.max(0, (a.health ?? 100) - (key === 'kick' ? 44 : 29))
        f.force = key === 'kick' ? 3.65 : 1.88
        f.reply = Math.max(f.reply, 0.64)
        s.signal('scuffle')
      }
    }
    const since = s.time - (f.impact ?? -4)
    const counter = f.reply
    a.pose = {
      guard: 0.66,
      recoil: Math.max(0, 1 - since * 2.9),
      strike: a.health === 0 ? 0 : clamp(1 - Math.abs(counter) * 4, 0, 1),
    }
    if (since < 0.28) push(a, h, f.force * dt * (1 - since / 0.28))
    if (a.health === 0) {
      a.pose.fall = Math.sin(Math.PI * clamp(since / 1.3, 0, 1))
      if (since > 1.3) {
        a.panic = s.time + 7
        a.flee = { x: p.x, z: p.z }
        a.health = 100
        return release(s)
      }
    } else {
      if (d > 1.16 && since > 0.36 && counter > 0.24) {
        a.speed = 1.38
        a.cycle += dt * 6.4
        push(a, h, -dt * a.speed)
      }
      f.reply -= dt
      if (counter > 0 && f.reply <= 0 && d < 1.49 && key !== 'dodge') {
        if (key === 'block') s.signal('guard')
        else {
          p.hp = Math.max(0, p.hp - 8)
          f.hurt = s.time
          s.signal('scuffle')
          push(p, h, -0.18)
          if (!p.hp) s.fail('Knocked down')
        }
      }
      if (f.reply < -0.28) f.reply = 1.15
    }
  }
  f.left -= dt
  if (f.left <= 0) f.action = null
  if (!a && !f.action) release(s)
}
