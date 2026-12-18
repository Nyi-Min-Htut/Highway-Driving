import { T, V, group, Batch, canvas, texture, lit } from './render.js'
import { rng, clamp } from './streets.js'
import { ribbon, spur, bridge, tunnel, stopAt, surface, length, region } from './tour.js'
import { wetAsphalt } from './surfaces.js'

export function highway(scene, art, roadView) {
  const road = wetAsphalt(art, roadView, true)
  road.vertexColors = true
  road.color.set(0xffffff)
  const landscape = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.91, side: T.DoubleSide })
  const sea = new T.MeshPhongMaterial({ color: 0x338d99, normalMap: art['asphalt-normal'], shininess: 90 })
  const labels = new Map(),
    cache = new Map()
  function section(start) {
    const root = group(scene),
      rand = rng(start + 11),
      ground = new Batch(),
      detail = new Batch(),
      pave = new Batch(),
      glow = new Batch(),
      water = new Batch()
    function at(d, r, y = 0) {
      const p = ribbon(d, r)
      return V(p.x, p.y + y, p.z)
    }
    function strip(b, d, left, right, y, col, end = d + 5) {
      b.face(
        at(d, left, y),
        at(d, right, y),
        at(end, right, y),
        at(end, left, y),
        col,
        Math.abs(right - left) / 6,
        (end - d) / 6
      )
    }
    function box(b, d, r, y, w, h, l, color) {
      const p = ribbon(d, r)
      b.box(p.x, p.y + y, p.z, w, h, l, color, -p.h)
    }
    function sign(d, r, h, text) {
      if (!labels.has(text)) {
        const map = texture(
          canvas(768, 144, (c) => {
            c.fillStyle = '#103841'
            c.fillRect(0, 0, 768, 144)
            c.strokeStyle = '#d4e7dd'
            c.lineWidth = 6
            c.strokeRect(7, 7, 754, 130)
            c.font = '700 62px Cond'
            c.fillStyle = 'white'
            c.textAlign = 'center'
            c.fillText(text, 384, 94, 710)
          })
        )
        labels.set(text, new T.MeshBasicMaterial({ map }))
      }
      for (const side of [0, Math.PI]) {
        const mesh = new T.Mesh(new T.PlaneGeometry(8, 1.5), labels.get(text))
        mesh.position.copy(at(d, r, h))
        mesh.rotation.y = -ribbon(d).h + side
        root.add(mesh)
      }
    }
    for (let d = start; d < Math.min(start + 200, length); d += 5) {
      const span = bridge(d),
        bore = tunnel(d),
        snow = d >= 4250 && d < 6600,
        sand = d >= 6730 && d < 8160,
        coast = d >= 8160 && d < 9300,
        port = d >= 9740 && d < 10500,
        stop = stopAt(d)
      const branch = spur(d),
        nextBranch = spur(d + 5)
      if (branch && nextBranch) {
        const sideRoad = (b, l, r, y, color) =>
          b.face(
            at(d, branch + l, y),
            at(d, branch + r, y),
            at(d + 5, nextBranch + r, y),
            at(d + 5, nextBranch + l, y),
            color,
            1,
            1
          )
        sideRoad(pave, -4.5, 4.5, 0.009, 0xc59d72)
        for (const x of [-4.2, 4.2]) {
          sideRoad(detail, x, x + 0.12, 0.025, 0xf5e7c4)
          if (d % 15 === 0 && branch > 14) box(detail, d, branch + x, 0.42, 0.15, 0.84, 0.15, 0xf9de9e)
        }
      }
      if (d === 6690 || d === 7820) {
        box(detail, d, 11.5, 2.7, 0.24, 5.4, 0.24, 0x484d52)
        sign(d, 11.5, 4.8, 'CANYON TRAIL   /   GRAVEL')
      }
      const type = surface(d),
        loose = ['Dirt', 'Gravel'].includes(type)
      const turf = snow ? 0xe4edf1 : sand ? 0xcb8b5b : coast ? 0xe9d090 : port ? 0x868477 : 0x63804a
      const pavement = loose ? (type === 'Dirt' ? 0xb07d55 : 0x998e7b) : snow ? 0xb3b8bd : 0x979ba2
      strip(pave, d, -9, 9, 0, pavement)
      if (stop) for (const s of [-1, 1]) strip(pave, d, s < 0 ? -16 : 9, s < 0 ? -9 : 16, 0, 0x999999)
      if (type !== 'Asphalt')
        for (let i = 0; i < 4; i++) {
          const x = rand() * 15 - 7.5
          strip(
            detail,
            d + rand() * 2,
            x,
            x + rand() * 0.8,
            0.012,
            loose ? 0x897465 : 0x383840,
            d + 2.1 + rand() * 2
          )
        }
      if (!loose)
        for (const s of [-1, 1]) {
          strip(detail, d, s * 0.14 - 0.055, s * 0.14 + 0.055, 0.025, 0xfdb946)
          strip(detail, d, s * 8 - 0.076, s * 8 + 0.076, 0.024, 0xefefe6)
          if (d % 10 === 0) strip(detail, d, s * 4 - 0.069, s * 4 + 0.069, 0.025, 0xf2eee1, d + 3.7)
        }
      if (span || coast || port) {
        water.flat(ribbon(d).x, -1, ribbon(d).z, 600, 15, 0xffffff, 34, 1)
      }
      for (const s of [-1, 1]) {
        const edge = stop ? 16 : 9
        if (!span) {
          const terrain = (u, x) => {
            const v = at(u, x * s),
              a = x < 19 ? 0 : x - 19
            v.y -= 0.06
            if (s === 1 && u >= 6710 && u <= 7800 && x <= 37) return v
            if (coast && s === 1) v.y -= a * 0.34
            else if (!port) {
              v.y +=
                a *
                (0.18 +
                  0.29 * Math.sin(u / 113 + s * 2) +
                  0.16 * Math.cos(u / 51 + x / 29) +
                  0.08 * Math.sin(u / 13 + x)) *
                (s > 0 ? 1 : -0.45)
              if (bore && x >= 18) v.y += 13
            }
            return v
          }
          const bands = [8.8, 18, 25, 37, 55, 84, 132]
          for (let j = 1; j < bands.length; j++) {
            const a = bands[j - 1],
              b = bands[j]
            let pts = [terrain(d, a), terrain(d, b), terrain(d + 5, b), terrain(d + 5, a)]
            if (s < 0) pts.reverse()
            ground.face(...pts, turf)
          }
          if (d % 70 === 0 && !(coast && s > 0) && d > 190 && d < length - 180) {
            const base = at(d, s * (177 + rand() * 125), -72),
              height = 98 + rand() * 95
            const peak = base.clone().add(V(rand() * 65 - 32, height, rand() * 45))
            const ring = Array.from({ length: 15 }, (_, i) =>
              base.clone().add(V(Math.cos(i * 0.419) * 143, 0, Math.sin(i * 0.419) * 143))
            )
            const ridge = ring.map((a) =>
              a
                .clone()
                .lerp(peak, 0.49 + rand() * 0.31)
                .add(V(rand() * 26 - 13, rand() * 33, rand() * 21 - 10))
            )
            for (let j = 0; j < 15; j++) {
              const a = ring[j],
                b = ring[(j + 1) % 15],
                c = ridge[j],
                e = ridge[(j + 1) % 15]
              ground.face(a, c, e, b, sand ? 0x924d32 : 0x34594b)
              ground.face(c, peak, e, null, snow ? 0xf6fcff : sand ? 0xcf8b61 : 0x558166)
            }
          }
          if (d > 900 && d < 2020 && s > 0 && !stop) {
            for (let n = 0; n < 7; n++) {
              const r = 21 + n * 3.6
              const a = terrain(d, r),
                b = terrain(d + 5, r)
              const w = terrain(d, r + 1.5),
                v = terrain(d + 5, r + 1.5)
              a.y += 0.76
              b.y += 0.76
              v.y += 0.43
              w.y += 0.43
              ground.face(a, w, v, b, n % 2 ? 0x94ab4c : 0x86a142)
              ground.face(a, b, b.clone().add(V(0, -1.6, 0)), a.clone().add(V(0, -1.6, 0)), 0x3f6932)
            }
            if (d % 330 === 0) {
              const p = terrain(d, 39)
              for (let i = 0; i < 6; i++) {
                const a = p.clone().add(V(0, i * 2, 0)),
                  b = a.clone().add(V(0, 2, 0))
                detail.rod(a, b, 9 - i * 1.3, 7.8 - i * 1.33, i % 2 ? 0xbd7922 : 0xf7cd56, 12, true)
              }
              detail.rod(p.clone().add(V(0, 12, 0)), p.clone().add(V(0, 26, 0)), 2, 0.04, 0xffbf35, 12)
            }
          }
          if (!bore && !stop && !port && d > 40 && d < length - 40) {
            for (let n = 0; n < 3; n++) {
              const x = 13 + rand() * 24
              if (sand || (coast && x > 20) || (d > 900 && d < 2020 && s > 0 && x > 18)) continue
              const a = terrain(d + rand() * 5, x),
                h = 3 + rand() * 8
              const p = (t) => a.clone().add(V(0, t * h, 0))
              detail.rod(p(-0.08), p(0.81), 0.24, 0.11, 0x61432e, 5)
              if (coast) {
                for (let k = 0; k < 9; k++) {
                  const u = k * 0.698
                  detail.rod(
                    p(0.81),
                    p(0.74 + rand() * 0.19).add(V(3 * Math.cos(u), 0, 3 * Math.sin(u))),
                    0.7,
                    0.04,
                    0x538432,
                    4
                  )
                }
              } else {
                const scale = 0.15 + 0.11 * rand()
                for (let k = 0; k < 5; k++) {
                  const base = 0.22 + k * 0.146,
                    tip = p(base + 0.31),
                    size = h * scale * (1 - k * 0.15)
                  const leaves = Array.from({ length: 11 }, (_, j) => {
                    const a = (j * 6.283) / 11 + k * 1.7,
                      r = size * (0.63 + rand() * 0.57)
                    return p(base + rand() * 0.135).add(V(Math.cos(a) * r, 0, Math.sin(a) * r))
                  })
                  for (let j = 0; j < 11; j++) {
                    const a = leaves[j],
                      b = leaves[(j + 1) % 11]
                    detail.face(
                      a,
                      tip,
                      b,
                      null,
                      snow && k >= 3 ? 0xdce3e6 : [0x223e2c, 0x2f5331, 0x375731, 0x436738, 0x607b46][k]
                    )
                  }
                }
              }
            }
          }
          if (port) {
            box(detail, d, s * 25, 2, 9, 4, 4.7, [0xb04f33, 0x3c617b, 0xd1ab65][(d / 5) % 3])
            if (d % 70 === 0) {
              box(detail, d, s * 32, 11, 2, 22, 2, 0xd97427)
              box(detail, d, s * 42, 22, 31, 1, 2, 0xe79b2d)
            }
          }
        }
        if (bore) {
          ground.face(at(d, s * 9), at(d, s * 9, 9), at(d + 5, s * 9, 9), at(d + 5, s * 9), 0x45474c)
          strip(ground, d, -9, 9, 9, 0x2c3236)
          strip(glow, d, s * 6 - 0.18, s * 6 + 0.18, 8.91, 0xffe5ac, d + 3)
          box(glow, d, s * 8.91, 1, 0.13, 0.2, 0.25, 0xffcc66)
        } else if (!stop && !(s === 1 && branch && branch < 15)) {
          const r = 8.9 * s
          detail.rod(at(d, r, 0.72), at(d + 5, r, 0.72), 0.106, 0.106, span ? 0xb04431 : 0xa5aaac, 5)
          box(detail, d, r, 0.37, 0.14, 0.74, 0.14, 0x666b71)
          if (d % 15 === 0) box(glow, d, r, 0.88, 0.17, 0.19, 0.16, 0xffbf45)
          if (span) {
            box(detail, d, r, -4, 0.83, 8, 0.82, 0x676d7b)
            if (d % 100 === 0) {
              box(detail, d, r, 13, 1.5, 36, 2.2, 0xb43422)
              box(detail, d, 0, 27, 19, 1.2, 1.5, 0xb43422)
              for (let n = -45; n <= 45; n += 9)
                if (n) detail.rod(at(d, r, 29), at(d + n, r, 1), 0.088, 0.088, 0xffedcd, 6)
            }
          }
          if (d % 35 === 0 && d > 25) {
            box(detail, d, r, 4, 0.14, 8, 0.15, 0x424953)
            box(detail, d, r * 0.84, 8, 3.2, 0.15, 0.16, 0x414956)
            box(glow, d, r * 0.72, 7.9, 1.07, 0.1, 0.36, 0xffecbc)
          }
        }
        if (stop && Math.abs(stop.d - d) < 2) {
          if (stop.service) {
            box(detail, d, s * 14.5, 2.6, 0.38, 5.2, 0.38, 0xeeeeee)
            box(detail, d, s * 13.9, 1, 0.86, 2, 1.4, 0x1d3949)
            box(glow, d, s * 13.9, 1.4, 0.92, 0.52, 0.93, 0x47fde4)
            box(detail, d, s * 13, 5.4, 7, 0.47, 23, 0x124453)
            box(glow, d, s * 13, 5.14, 7, 0.13, 23, 0x58ffdc)
            box(detail, d, s * 21, 2.3, 9, 4.6, 19, 0xe7c991)
            box(detail, d, s * 21, 4.7, 10, 0.57, 20, 0x934439)
            for (let k = -6; k <= 6; k += 3) box(detail, d + k, s * 16.42, 2, 0.21, 2.3, 2.5, 0x293945)
          } else {
            box(detail, d, s * 15, 0.53, 0.54, 0.53, 5, 0x734528)
            for (let k = -18; k <= 18; k += 4) box(detail, d + k, s * 12, 0.056, 6, 0.06, 0.114, 0xffffff)
          }
        }
      }
      if (d === 11490) {
        for (const r of [-8, 0, 8]) {
          box(detail, d, r, 3, 0.56, 6, 1.5, 0x435465)
          box(glow, d, r, 1, 0.61, 0.25, 1.6, 0xffad38)
        }
        box(detail, d, 0, 6.1, 21, 0.52, 8, 0x255064)
        for (const r of [-6, -2, 2, 6]) box(glow, d, r, 5.66, 1, 0.24, 7.6, 0x59ffc2)
        sign(d, 0, 7.25, 'WEST TOLL   /   EXPRESS')
      }
      if ((stop && stop.d === d) || d === 70 || d === 11540 || (d % 1000 === 0 && d > 0)) {
        for (const s of [-1, 1]) box(detail, d, s * 8.7, 3.5, 0.25, 7, 0.25, 0x525f63)
        box(detail, d, 0, 7, 17.6, 0.3, 0.25, 0x525f63)
        sign(d, 0, 6.5, stop?.name || region(d))
      }
    }
    const asphalt = pave.mesh(root, road, false)
    asphalt.layers.set(1)
    ground.mesh(root, landscape, false)
    detail.mesh(root)
    glow.mesh(root, lit, false, false)
    water.mesh(root, sea, false, false)
    return root
  }
  return (trip, quality) => {
    const center = Math.floor((trip?.place?.d ?? (trip?.citySide ? length - 1 : 0)) / 200) * 200
    const range = quality < 0.75 ? 1 : 2
    for (const [d, o] of cache) {
      o.visible = !!trip && Math.abs(d - center) <= range * 200
      if (!trip || Math.abs(d - center) > 600) {
        scene.remove(o)
        o.traverse((m) => m.geometry?.dispose())
        cache.delete(d)
      }
    }
    if (!trip) return
    for (let i = -range; i <= range; i++) {
      const d = center + i * 200
      if (d >= 0 && d < length && !cache.has(d)) cache.set(d, section(d))
    }
  }
}
