// Offline processing of the audited CC BY meshes listed in assets/CREDITS.txt.
// Use the original GLBs as test-results/{m3,phantom,fit,r35}.glb.
import * as T from 'three'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import { inspect } from './inspect.mjs'
import { batches, write } from './compress.mjs'
import { cutDoors } from '../../src/doorCut.js'
import { specs } from '../../src/fleet.js'
const { PNG } = createRequire(import.meta.url)('playwright-core/lib/utilsBundle')
const paint = [0xffffff, 0.22, 0.52, 1],
  chrome = [0xb8b9bf, 0.17, 0.87, 0],
  alloy = [0x87888c, 0.3, 0.72, 0],
  dark = [0x18191c, 0.42, 0.18, 0],
  leather = [0x303139, 0.65, 0.03, 0],
  carbon = [0x1a1d22, 0.36, 0.48, 5],
  amber = [0xba621b, 0.33, 0.27, 7],
  red = [0x92000c, 0.21, 0.38, 2],
  led = [0xe5f4ff, 0.16, 0.39, 3],
  glass = [0x243448, 0.12, 0.42, 4],
  tire = [0x18181a, 0.8, 0.02, 0]
const data = {
  m3: {
    id: 7,
    count: 149,
    half: 0.985,
    ground: -0.7678,
    top: 0.7539,
    nose: 2.4943,
    tail: -2.4998,
    f: 1.63,
    r: -1.3913,
  },
  r35: {
    id: 13,
    count: 207,
    half: 222.378,
    ground: -25.3677,
    top: 290.789,
    nose: 541.53,
    tail: -545.23,
    f: 332.9,
    r: -319.37,
  },
  phantom: {
    id: 10,
    count: 40,
    half: 7.0018,
    ground: -5.5684,
    top: 5.661,
    nose: 19.29,
    tail: -19.842,
    f: 13.9,
    r: -10.266,
  },
  fit: {
    id: 21,
    count: 18,
    half: 47.37,
    ground: -42.84,
    top: 42.84,
    nose: -111.924,
    tail: 111.924,
    f: -64.43,
    r: 75.1,
  },
}
function fitStyle(mat, x, y, z) {
  const [r, g, b, a] = mat
  if (a < 170 && y > 0.77 && z < 1.59 && z > -1.42) return glass
  if (y > 0.5 && z > 1.56 && Math.abs(x) > 0.51 && r > g * 1.45 && r > 85) return red
  if (b > g * 1.22 && b > r * 1.42 && b > 57) return paint
  if (z < -1.46 && y > 0.45 && Math.abs(x) > 0.41 && r > 166 && g > 167) return led
  if (r > g * 1.32 && r > 77) return leather
  return r > 181 ? chrome : r > 99 ? alloy : r > 53 ? leather : dark
}
function style(name, id, m) {
  if (name === 'm3') {
    if ([93, 94, 74, 75, 83, 87, 90, 128, 130, 132, 135].includes(id)) return
    if ([63, 65, 67, 73].includes(id)) return glass
    if ([127, 129, 131].includes(id)) return red
    if ([80, 81, 89].includes(id)) return led
    if ([22, 23].includes(id)) return amber
    if (m.startsWith('Car_Paint')) return paint
    if (/Alu|Metal|Headlight|Steel/.test(m) && !m.includes('Black')) return chrome
    if (m.includes('Leather')) return leather
    if (id === 134) return [0x69040b, 0.25, 0.48, 0]
    return dark
  }
  if (name === 'phantom') {
    if ([33, 34, 36].includes(id)) return
    if ([0, 2, 10, 17].includes(id)) return paint
    if ([12, 13, 14, 15, 20].includes(id)) return glass
    if (id === 22) return red
    if (id === 35) return led
    if ([7, 37, 38, 39].includes(id)) return dark
    return chrome
  }
  if (/^(window|glass)$/.test(m)) return m === 'window' ? glass : null
  if (!id || id === 114 || /detail_glass_cle|numplate/.test(m) || [16, 51, 125, 117].includes(id)) return
  if (m === 'body') return paint
  if (/drlwhite|xenon|hidhead/.test(m)) return led
  if (m === 'detail_glass_red' || m === 'taillight2S') return red
  if (/indicator/.test(m)) return amber
  if (/chrome|metal|mirror|badge|emblem|reverse/.test(m)) return chrome
  if (/carbon/.test(m)) return carbon
  if (/leather|cloth|headliner/.test(m)) return leather
  return dark
}
function indicesOf(g, fn) {
  const a = g.index.array,
    p = g.attributes.position.array
  const groups = new Map()
  for (let j = 0; j < a.length; j += 3) {
    const u = a[j] * 3,
      v = a[j + 1] * 3,
      w = a[j + 2] * 3
    const key = fn(
      (p[u] + p[v] + p[w]) / 3,
      (p[u + 1] + p[v + 1] + p[w + 1]) / 3,
      (p[u + 2] + p[v + 2] + p[w + 2]) / 3,
      a[j],
      a[j + 1],
      a[j + 2]
    )
    if (!key) continue
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(a[j], a[j + 1], a[j + 2])
  }
  return groups
}
function splitDoors(a, m) {
  const part = {
    positions: a.p,
    normals: a.n,
    colors: a.color,
    surface: a.surface,
    panels: a.panel,
    indices: a.i,
  }
  cutDoors(part, m)
  a.i = part.indices
}
for (const name of process.argv.slice(2)) {
  const nodes = await inspect(name),
    d = data[name],
    model = specs[d.id]
  if (nodes.length !== d.count) throw Error('Unexpected revision of ' + name)
  const buffer = fs.readFileSync('test-results/' + name + '.glb')
  const meta = JSON.parse(buffer.subarray(20, 20 + buffer.readUInt32LE(12)))
  const license = meta.asset.extras
  if (!license.license.includes('CC-BY-4.0')) throw Error('Check license')
  let pixels
  if (name === 'fit') {
    const img = meta.images[meta.textures[0].source],
      view = meta.bufferViews[img.bufferView]
    const begin = 28 + buffer.readUInt32LE(12) + view.byteOffset
    pixels = PNG.sync.read(buffer.subarray(begin, begin + view.byteLength))
  }
  const segments = [d.nose, d.f, d.r, d.tail]
  const target = [
    -model.length / 2,
    model.bias - model.wheelbase / 2,
    model.bias + model.wheelbase / 2,
    model.length / 2,
  ]
  const sign = Math.sign(d.tail - d.nose)
  const items = []
  for (const [i, node] of nodes.entries()) {
    const g = node.geometry.clone().applyMatrix4(node.matrixWorld)
    const p = g.attributes.position,
      n = g.attributes.normal
    const mat = node.material.name
    // Select one straight rear wheel as a shared rim and separate the fixed brake.
    if (name === 'm3' && ((i >= 45 && i <= 62) || (i >= 103 && i <= 120))) {
      if ([103, 104, 105, 106, 107, 110, 111].includes(i)) {
        g.translate(-0.812, 0.4117, 1.3913).scale(0.86, 0.916, 0.916)
        items.push([
          i === 110 ? 'brake' : 'rim',
          g,
          g.index.array,
          i === 111 ? tire : i === 110 ? [0x952017, 0.29, 0.32, 0] : i === 107 ? chrome : alloy,
          false,
          i === 111 ? 0.63 : 0.27,
        ])
      }
      continue
    }
    if (name === 'phantom' && ([18, 19].includes(i) || (i >= 25 && i <= 32))) {
      if ([19, 27, 28, 31, 32].includes(i)) {
        const idx = indicesOf(g, (x) => (x > 0 ? tire : null)).get(tire)
        g.translate(-5.62, 2.86, 10.266).scale(0.142, 0.147, 0.147)
        items.push([
          i === 32 ? 'brake' : 'rim',
          g,
          idx,
          i === 19 ? tire : i === 28 ? dark : i === 27 ? chrome : alloy,
          false,
          0.13,
        ])
      }
      continue
    }
    if (
      name === 'r35' &&
      (Number(node.parent.name.slice(3)) >= 168 ||
        mat === 'Material__6' ||
        [25, 31, 73, 106, 111, 120].includes(i))
    ) {
      if ([22, 62, 110, 60, 204, 176, 177, 189, 190, 120, 111, 25].includes(i)) {
        g.translate(-189.6, -55.77, 319.4).scale(0.00436, 0.00437, 0.00437)
        items.push([
          i === 25 ? 'brake' : 'rim',
          g,
          g.index.array,
          mat === 'Material__6'
            ? tire
            : i === 25
              ? [0xd74312, 0.3, 0.38, 0]
              : i === 22
                ? [0x454751, 0.27, 0.85, 0]
                : i === 110
                  ? dark
                  : alloy,
          false,
          mat === 'Material__6' ? 0.055 : 0.69,
        ])
      }
      continue
    }
    const sx = (sign * model.width) / (2 * d.half),
      sy = model.height / (d.top - d.ground)
    const normal = new T.Vector3()
    for (let k = 0; k < p.count; k++) {
      const z = p.getZ(k),
        j = (z - d.f) * sign < 0 ? 0 : (z - d.r) * sign < 0 ? 1 : 2
      const factor = (target[j + 1] - target[j]) / (segments[j + 1] - segments[j])
      p.setXYZ(k, p.getX(k) * sx, (p.getY(k) - d.ground) * sy, target[j] + (z - segments[j]) * factor)
      normal.set(n.getX(k) / sx, n.getY(k) / sy, n.getZ(k) / factor).normalize()
      n.setXYZ(k, normal.x, normal.y, normal.z)
    }
    if (name === 'fit') {
      const uv = g.attributes.uv,
        w = pixels.width
      const sample = (u, v) => 4 * ((Math.floor(u * w + w) % w) + w * (Math.floor(v * w + w) % w))
      const rim = new Map()
      const groups = indicesOf(g, (x, y, z, a, b, c) => {
        const u = (uv.getX(a) + uv.getX(b) + uv.getX(c)) / 3,
          v = (uv.getY(a) + uv.getY(b) + uv.getY(c)) / 3
        const k = sample(u, v),
          rgb = pixels.data.subarray(k, k + 4)
        const axle = model.bias + Math.sign(z) * 1.25
        if (Math.abs(x) > 0.603 && Math.hypot(z - axle, y - 0.3) < 0.314) {
          if (x > 0 && z > 0) {
            const tone = Math.hypot(z - axle, y - 0.3) > 0.218 ? tire : rgb[0] < 75 ? dark : alloy
            if (!rim.has(tone)) rim.set(tone, [])
            rim.get(tone).push(a, b, c)
          }
          return
        }
        return fitStyle(rgb, x, y, z)
      })
      for (const [tone, idx] of groups)
        items.push([tone === glass ? 'glass' : 'body', g, idx, tone, false, tone === paint ? 0.39 : 0.26])
      if (rim.size) {
        const wheel = g.clone().translate(-0.736, -0.32, -1.329).scale(0.82, 0.966, 0.92)
        for (const [tone, idx] of rim) items.push(['rim', wheel, idx, tone, false, 0.26])
      }
      continue
    }
    const tone = style(name, i, mat)
    if (!tone) continue
    const door =
      name === 'm3'
        ? [4, 29, 30, 31, 63].includes(i)
        : name === 'r35'
          ? [164, 169, 85, 113, 136, 172].includes(i)
          : i === 17
    const ratio =
      name === 'phantom'
        ? i === 4
          ? 0.025
          : i === 0
            ? 0.73
            : 0.29
        : name === 'm3'
          ? 0.28 + (tone === paint ? 0.14 : 0)
          : tone === paint
            ? 1
            : 0.61
    items.push([tone === glass ? 'glass' : 'body', g, g.index.array, tone, door, ratio])
  }
  for (let lod = 0; lod < 3; lod++) {
    const { add, result } = batches(lod)
    for (const [key, g, idx, finish, door, ratio] of items) {
      if ((lod && key === 'brake') || (lod === 2 && idx.length < 900 && finish !== red && finish !== led))
        continue
      add(key, g, idx, finish, door, Math.min(1, ratio * [1, 0.32, 0.048][lod]))
    }
    if (!lod && name !== 'm3') {
      for (const part of [result.body, result.glass]) splitDoors(part, model.door)
    }
    write(name, license.title + ' by ' + license.author + ' CC BY 4.0. Adapted for Bayline.', lod, result)
  }
}
