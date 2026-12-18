import { T, V, Batch, group, texture, canvas } from './render.js'
import { offset } from './streets.js'

// A removable carbon wing, viewed from both chase cameras. Separate the
// mounts from the blade so they stay with the body when its bolts shear.
export function aero(chassis, scene) {
  const supports = group(chassis),
    fin = group(chassis, 0, 1.063, 2.064)
  fin.name = 'active-aero'
  const dark = 0x15171c,
    grey = 0x3c3f45
  const base = new Batch(),
    wing = new Batch()
  for (const s of [-1, 1]) {
    base.box(0.51 * s, 0.925, 2.026, 0.093, 0.026, 0.25, 0x25262c)
    base.rod(V(0.51 * s, 0.86, 1.96), V(0.51 * s, 1.067, 2.045), 0.021, 0.016, dark)
    base.rod(V(0.51 * s, 0.86, 2.077), V(0.51 * s, 1.071, 2.12), 0.022, 0.017, dark)
    base.rod(V(0.51 * s, 0.936, 2.077), V(0.51 * s, 1.046, 2.035), 0.011, 0.011, grey)
    const tip = (y, z) => V(s * 0.936, y, z)
    wing.face(tip(-0.069, -0.114), tip(-0.027, 0.17), tip(0.076, 0.16), tip(0.047, -0.112), dark)
    wing.rod(tip(0.047, -0.112), tip(0.076, 0.16), 0.006, 0.006, 0xb88752)
    for (let i = 0; i < 10; i++) {
      const x = i * 0.094 * s,
        u = x + 0.094 * s
      const vertex = (x, z) => V(x, 0.037 * x * x + z * 0.067, z + 0.056 * x * x)
      wing.face(vertex(x, 0.116), vertex(u, 0.116), vertex(u, -0.109), vertex(x, -0.109), dark)
      wing.rod(vertex(x, 0.122), vertex(u, 0.122), 0.014, 0.014, 0x13161b, 6)
      wing.rod(vertex(x, -0.109), vertex(u, -0.109), 0.021, 0.021, grey, 6)
    }
  }
  const carbon = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.34,
    metalness: 0.46,
    side: T.DoubleSide,
  })
  base.mesh(supports, carbon)
  wing.mesh(fin, carbon)
  const lettering = texture(
    canvas(512, 56, (c) => {
      c.fillStyle = '#101216'
      c.fillRect(0, 0, 512, 56)
      c.fillStyle = '#d6d8db'
      c.font = '800 41px Barlow'
      c.textAlign = 'center'
      c.fillText('V  E  L  O  C  E', 256, 43)
      c.fillStyle = '#ba1820'
      c.fillRect(0, 1, 512, 3)
    })
  )
  const badge = new T.Mesh(new T.PlaneGeometry(0.48, 0.052), new T.MeshBasicMaterial({ map: lettering }))
  badge.position.set(0, 0.738, 2.346)
  chassis.add(badge)
  const lamps = new Batch()
  for (const s of [-1, 1]) lamps.box(0.276 * s, 0.781, 2.332, 0.51, 0.007, 0.012, 0xff0505)
  const strip = lamps.mesh(chassis, new T.MeshBasicMaterial({ color: 0xff1313 }), false, false)
  let flight = null
  return (car, time, near) => {
    const damaged = car.tail > 0.59
    badge.visible = strip.visible = near && car.tail < 0.15
    strip.material.color.setRGB(car.braking ? 6 : 1.7, 0.006, 0.001)
    supports.visible = near && !damaged
    if (!damaged) {
      if (flight) {
        chassis.add(fin)
        flight = null
      }
      fin.visible = near
      fin.position.set(0, 1.063, 2.064)
      fin.rotation.set(car.braking ? -0.2 : -0.038, 0, car.tail * 0.21)
      return
    }
    if (!flight) {
      const origin = offset(car, car.h, 0, -2.03)
      flight = { ...origin, start: time, h: car.h, height: car.y + 1.03 }
      scene.add(fin)
    }
    const t = time - flight.start
    fin.visible = t < 6
    if (!fin.visible) return
    const p = offset(flight, flight.h, 1.3 * Math.min(1.52, t), -3.4 * Math.min(1.57, t))
    const air = flight.height + 3.4 * t - 5.9 * t * t
    const bounce = Math.max(0, 0.31 - 8 * (t - 0.978) ** 2)
    fin.position.set(p.x, 0.115 + Math.max(air, bounce), p.z)
    fin.rotation.set(
      Math.min(1, t) * Math.PI * 2,
      -flight.h + Math.min(t, 1.4) * 2,
      Math.sin(11 * t) * Math.max(0, 1 - t),
      'YXZ'
    )
  }
}
