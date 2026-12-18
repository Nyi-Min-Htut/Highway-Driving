// Offline conversion of ARjun.JS's GTR-r34 (CC BY 4.0). See assets/CREDITS.txt.
// Run from the project root with the original GLB in test-results/arjun.glb.
import { car, components } from './source.mjs'
import * as T from 'three'
import { batches as createBatches, write } from './compress.mjs'
if (car.length !== 109 || car[39].material.name !== 'Main') throw Error('Expected the audited GLB revision')
const parts = {}
for (const id of [64, 65, 51, 38, 39, 79]) parts[id] = components(car[id].geometry)
const sx = 1.785 / 3.678,
  sy = 1.36 / 2.6694,
  sz = 4.6 / 9.1632
const paint = [0xffffff, 0.235, 0.53, 1],
  rubber = [0x17191b, 0.76, 0, 0],
  metal = [0xbec3ca, 0.21, 0.86, 0],
  carbon = [0x24262b, 0.36, 0.48, 5],
  trim = [0x292b31, 0.59, 0.04, 0]
const surfaces = {
  38: rubber,
  39: paint,
  40: paint,
  41: rubber,
  42: paint,
  43: metal,
  44: [0xb7d6e2, 0.08, 0.93, 0],
  45: metal,
  50: [0x829399, 0.14, 0.56, 4],
  51: [0x8a0011, 0.17, 0.36, 22],
  52: [0xd37326, 0.21, 0.34, 7],
  53: [0xff9006, 0.22, 0.4, 7],
  54: [0xff7e06, 0.23, 0.35, 7],
  55: [0x9f0024, 0.23, 0.3, 0],
  56: metal,
  57: metal,
  58: [0xeef2ff, 0.12, 0.58, 3],
  59: metal,
  60: [0xceddf3, 0.15, 0.72, 3],
  61: rubber,
  62: metal,
  63: [0xe31721, 0.26, 0.5, 0],
  66: paint,
  67: carbon,
  68: paint,
  69: paint,
  70: paint,
  71: paint,
  72: paint,
  73: paint,
  74: carbon,
  75: paint,
  76: [0x94989e, 0.26, 0.78, 23],
  77: paint,
  78: paint,
  79: rubber,
  84: [0x797b7f, 0.38, 0.69, 0],
  85: rubber,
  86: metal,
  108: metal,
}
function interior(id, j, c, size) {
  if (id === 64) {
    if ([2, 3, 5, 6, 13, 20, 21, 22].includes(j)) return [0x42454e, 0.84, 0, 0]
    if ([15, 16, 44, 56, 28, 33, 42, 41, 47, 52, 54, 63].includes(j)) return metal
    if (j === 46) return trim
    if ([1, 39, 4, 7, 24, 49, 53, 57, 19, 11, 14].includes(j)) return [0x191b20, 0.49, 0.06, 0]
    if (j === 10 || j === 18) return [0x35383d, 0.68, 0.03, 0]
    if ([8, 9, 35, 40].includes(j)) return [0x30333b, 0.68, 0.05, 0]
    return trim
  }
  if (c.y < 0.6 || Math.abs(c.z) > 2.4) return rubber
  if (c.y > 1.99) return trim
  if (c.z < 0.85 && c.y > 1.2 && c.x < -0.2) return [0x191b20, 0.49, 0.06, 0]
  if (size.x < 0.21 && size.y < 0.11 && c.z > 0.4 && c.z < 1.64) return [0x888e91, 0.32, 0.46, 0]
  return [0x24272c, 0.54, 0.08, 0]
}
function batches(lod) {
  const { add, result } = createBatches(lod)
  // Upholstery profiles follow the door aperture. Cross sections are lofted
  // along the glass and shaped around the arm rest and inset switch bank.
  if (!lod)
    for (const side of [-1, 1]) {
      function loft(profile, finish, steps = 28) {
        const path = new T.CatmullRomCurve3(
          profile.map((v) => new T.Vector3(v[0], v[1], 0)),
          true,
          'centripetal'
        )
        const geometry = new T.ExtrudeGeometry(
          new T.Shape(path.getPoints(steps).map((p) => new T.Vector2(p.x, p.y))),
          { depth: 0.021, bevelSize: 0.004, bevelThickness: 0.006, bevelSegments: 4 }
        )
        const p = geometry.attributes.position
        for (let n = 0; n < p.count; n++) {
          const z = p.getX(n),
            y = p.getY(n),
            x = p.getZ(n)
          const inset = profile[0][2]
          p.setXYZ(n, side * (inset - x - 0.042 * z * z - 0.065 * (y - 0.52) ** 2), y, z)
        }
        geometry.computeVertexNormals()
        add(
          'body',
          geometry,
          Array.from({ length: p.count }, (_, i) => i),
          finish,
          true
        )
      }
      loft(
        [
          [-0.695, 0.846, 0.75],
          [-0.614, 0.874],
          [-0.17, 0.881],
          [0.403, 0.89],
          [0.486, 0.86],
          [0.497, 0.59],
          [0.472, 0.328],
          [0.141, 0.313],
          [-0.451, 0.32],
          [-0.684, 0.387],
        ],
        trim,
        52
      )
      loft(
        [
          [-0.57, 0.705, 0.715],
          [-0.46, 0.752],
          [-0.18, 0.787],
          [0.441, 0.785],
          [0.435, 0.55],
          [-0.34, 0.54],
        ],
        [0x47484d, 0.79, 0, 0]
      )
      loft(
        [
          [-0.54, 0.558, 0.682],
          [-0.39, 0.631],
          [-0.14, 0.643],
          [0.11, 0.608],
          [0.453, 0.601],
          [0.426, 0.499],
          [-0.18, 0.494],
        ],
        trim
      )
      loft(
        [
          [-0.431, 0.745, 0.685],
          [-0.385, 0.781],
          [-0.265, 0.78],
          [-0.232, 0.721],
          [-0.243, 0.678],
          [-0.403, 0.684],
        ],
        rubber
      )
      loft(
        [
          [-0.402, 0.724, 0.659],
          [-0.37, 0.74],
          [-0.279, 0.754],
          [-0.26, 0.721],
          [-0.278, 0.7],
          [-0.32, 0.719],
        ],
        metal
      )
      for (let k = 0; k < 3; k++) {
        const z = -0.409 + 0.059 * k
        loft(
          [
            [z, 0.614, 0.655],
            [z + 0.038, 0.616],
            [z + 0.044, 0.592],
            [z, 0.589],
          ],
          k === 0 ? metal : rubber,
          14
        )
      }
    }
  for (let id = 38; id < car.length; id++) {
    if (
      (id > 86 && id !== 108) ||
      id === 45 ||
      (lod === 2 && [38, 42, 43, 44, 52, 53, 54, 57, 59, 61, 62, 63, 79, 84, 86, 108].includes(id))
    )
      continue
    const g = car[id].geometry.clone()
    g.scale(-sx, sy, -sz).translate(0, 0.0128 * sy, 0.1081 * sz)
    const glass = id >= 46 && id <= 50
    const factor = [0.32, 0.094, 0.026][lod]
    if ([64, 65].includes(id)) {
      for (const [j, { indices, box }] of parts[id].entries()) {
        const c = box.getCenter(new T.Vector3()),
          size = box.getSize(new T.Vector3())
        const steer =
          (id === 64 && [1, 39].includes(j)) ||
          (id === 65 &&
            c.z > 0.61 &&
            box.max.z < 0.85 &&
            c.x < -0.24 &&
            c.y > 1.19 &&
            c.y < 1.95 &&
            box.min.z > 0.59)
        const door =
          (id === 64 && [8, 9, 35, 40].includes(j)) ||
          (Math.abs(c.x) > 1.29 && c.y < 1.8 && box.max.z < 1.69 && box.min.z > -0.96)
        if (lod === 2 || (lod === 1 && (id === 65 || j > 35 || steer))) continue
        add(steer ? 'steer' : 'body', g, indices, interior(id, j, c, size), door, lod ? 0.09 : 1)
      }
      continue
    }
    if (id === 39 || id === 79) {
      for (const [k, { indices }] of parts[id].entries()) {
        add('body', g, indices, id === 79 ? rubber : k < 2 ? paint : trim, id === 39 || k >= 4, factor)
      }
      continue
    }
    if (id === 44 && lod === 0) add('mirrors', g, g.index.array, metal)
    if (id >= 61 && id <= 63 && lod === 0) {
      const badge = g.clone().rotateY(Math.PI).scale(0.84, 0.84, 0.84).translate(0.35, 0.278, 0.355)
      add('body', badge, badge.index.array, surfaces[id])
    }
    if (id === 38) {
      for (const { indices, box } of parts[id]) {
        const c = box.getCenter(new T.Vector3())
        add(
          c.z < 0 ? 'body' : c.x > 0.11 ? 'passenger' : 'driver',
          g,
          indices,
          rubber,
          false,
          lod ? 0.07 : 0.22
        )
      }
      continue
    }
    if (id >= 80 && id <= 83 && (lod > 0 || id >= 82)) continue
    const ratio =
      id === 108
        ? 0.12
        : id >= 80 && id <= 83
          ? 0.09
          : glass || id === 51 || id === 75 || id === 68
            ? factor * 1.82
            : factor
    add(
      glass ? 'glass' : 'body',
      g,
      g.index.array,
      glass ? [0x26313a, 0.11, 0.48, 4] : surfaces[id] || rubber,
      (id >= 39 && id <= 44) || id === 46,
      ratio
    )
  }
  // Use the unsteered rear wheel at all four corners. Keep the fixed caliper off the rotating rim.
  for (const id of [27, 91, 92, 93, 94, 104, 105, 34, 37]) {
    if (lod > 0 && ![27, 93, 104].includes(id)) continue
    if (lod === 2 && id === 104) continue
    const g = car[id].geometry.clone()
    g.translate(1.425, 0.0 - 0.6784, 2.4698).scale(-0.388, 0.476, -0.476)
    const caliper = id === 34 || id === 37
    add(
      caliper ? 'brake' : 'rim',
      g,
      g.index.array,
      id === 27
        ? [0x19191b, 0.8, 0.025, 0]
        : id === 34 || id === 91
          ? [0xb4251a, 0.32, 0.4, 0]
          : id === 93
            ? [0x66646a, 0.27, 0.74, 0]
            : metal,
      false,
      id === 27 ? [1, 0.43, 0.17][lod] : caliper ? 0.037 : [0.22, 0.075, 0.018][lod]
    )
  }
  return result
}
for (const i of [0, 1, 2])
  write('r34', 'GTR-r34 by ARjun.JS, CC BY 4.0. Adapted for Bayline. See CREDITS.txt.', i, batches(i))
